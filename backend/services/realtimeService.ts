import type { Server as HttpServer, IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, WebSocket } from 'ws';
import { store, StoredProduct, computeTrendScore } from '../config/db.ts';

export interface LiveMarketplaceEvent {
  id: string;
  type: 'order:placed' | 'cart:add' | 'product:view' | 'review:added' | 'product:updated' | 'product:created';
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  message: string;
  timestamp: string;
}

export type EnrichedProduct = StoredProduct & {
  activeViewers: number;
};

class RealtimeMarketplaceHub {
  private wss: WebSocketServer | null = null;
  private socketWatches = new Map<WebSocket, Set<string>>();
  private productWatchers = new Map<string, Set<WebSocket>>();
  private recentEvents: LiveMarketplaceEvent[] = [];

  public init(httpServer: HttpServer) {
    if (this.wss) return;

    this.wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

    httpServer.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const reqUrl = request.url || '';
      if (!reqUrl.startsWith('/ws/live')) {
        return;
      }

      const originHeader = request.headers.origin;
      if (originHeader) {
        try {
          const parsedOrigin = new URL(originHeader);
          const forwardedHost = Array.isArray(request.headers['x-forwarded-host'])
            ? request.headers['x-forwarded-host'][0]
            : request.headers['x-forwarded-host'];
          const expectedHost = (forwardedHost || request.headers.host || '').split(',')[0].trim();
          const appUrlHost = process.env.APP_URL ? new URL(process.env.APP_URL).host : '';
          const isLocal = parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1';
          if (parsedOrigin.host !== expectedHost && parsedOrigin.host !== appUrlHost && !isLocal) {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
            socket.destroy();
            return;
          }
        } catch {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      }

      this.wss?.handleUpgrade(request, socket, head, (ws) => {
        this.wss?.emit('connection', ws, request);
      });
    });

    this.wss.on('connection', (ws: WebSocket) => {
      this.socketWatches.set(ws, new Set());

      // Send authoritative initial snapshot
      this.sendToSocket(ws, {
        type: 'init',
        payload: this.getLiveSnapshot()
      });

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as { type?: unknown; productId?: unknown };
          if (msg.type === 'product:watch' && typeof msg.productId === 'string' && msg.productId.length <= 64) {
            this.watchProduct(ws, msg.productId);
          } else if (msg.type === 'product:unwatch' && typeof msg.productId === 'string' && msg.productId.length <= 64) {
            this.unwatchProduct(ws, msg.productId);
          } else if (msg.type === 'ping') {
            this.sendToSocket(ws, { type: 'pong', timestamp: new Date().toISOString() });
          }
        } catch {
          // Ignore malformed WS payloads
        }
      });

      ws.on('close', () => {
        this.cleanupSocket(ws);
      });

      ws.on('error', () => {
        this.cleanupSocket(ws);
      });
    });

    // Seed initial event entries from real persisted orders/products on startup
    if (this.recentEvents.length === 0) {
      const topProducts = [...store.db.products]
        .sort((a, b) => (b.trendScore || 0) - (a.trendScore || 0))
        .slice(0, 4);
      this.recentEvents = topProducts.map((p, idx) => ({
        id: `evt-seed-${p._id}`,
        type: idx === 0 ? 'order:placed' : 'cart:add',
        productId: p._id,
        productName: p.name,
        productImage: p.images[0] || '/assets/products/smartphone.svg',
        price: p.price,
        message: p.lastEventLabel || `${p.unitsSoldToday} sold today`,
        timestamp: p.lastActivityAt || p.createdAt
      }));
    }
  }

  private watchProduct(ws: WebSocket, productId: string) {
    const product = store.db.products.find((p) => p._id === productId);
    if (!product) return;

    const watched = this.socketWatches.get(ws);
    if (watched && !watched.has(productId) && watched.size < 50) {
      watched.add(productId);
      let watchers = this.productWatchers.get(productId);
      if (!watchers) {
        watchers = new Set();
        this.productWatchers.set(productId, watchers);
      }
      watchers.add(ws);

      product.viewsCount = (product.viewsCount || 0) + 1;
      product.trendScore = computeTrendScore(product);
      product.lastActivityAt = new Date().toISOString();
      store.save();

      this.recordEvent({
        type: 'product:view',
        product,
        message: `${this.getActiveViewerCount(product._id)} shopper${this.getActiveViewerCount(product._id) === 1 ? '' : 's'} viewing now`
      });
      this.broadcastProductUpdate(product._id);
    }
  }

  private unwatchProduct(ws: WebSocket, productId: string) {
    const watched = this.socketWatches.get(ws);
    if (!watched || !watched.has(productId)) return;
    watched.delete(productId);
    const watchers = this.productWatchers.get(productId);
    if (watchers) {
      watchers.delete(ws);
      if (watchers.size === 0) {
        this.productWatchers.delete(productId);
      }
    }
    this.broadcastProductUpdate(productId);
  }

  private cleanupSocket(ws: WebSocket) {
    const watched = this.socketWatches.get(ws);
    this.socketWatches.delete(ws);
    if (!watched) return;
    for (const productId of watched) {
      const watchers = this.productWatchers.get(productId);
      if (watchers) {
        watchers.delete(ws);
        if (watchers.size === 0) {
          this.productWatchers.delete(productId);
        }
      }
      this.broadcastProductUpdate(productId);
    }
  }

  public getActiveViewerCount(productId: string): number {
    return this.productWatchers.get(productId)?.size || 0;
  }

  public getTotalConnectedClients(): number {
    return this.wss?.clients.size || 0;
  }

  public enrichProduct(p: StoredProduct): EnrichedProduct {
    return {
      ...p,
      activeViewers: this.getActiveViewerCount(p._id)
    };
  }

  public getLiveSnapshot() {
    const trendingProducts = [...store.db.products]
      .filter((p) => p.isAvailable)
      .sort((a, b) => (b.trendScore || 0) - (a.trendScore || 0))
      .slice(0, 8)
      .map((p) => this.enrichProduct(p));

    const totalUnitsSoldToday = store.db.products.reduce((sum, p) => sum + (p.unitsSoldToday || 0), 0);
    const totalCartAddsToday = store.db.products.reduce((sum, p) => sum + (p.cartAddsToday || 0), 0);

    return {
      connectedShoppers: this.getTotalConnectedClients(),
      totalUnitsSoldToday,
      totalCartAddsToday,
      trendingProducts,
      recentEvents: this.recentEvents.slice(0, 12),
      serverTime: new Date().toISOString()
    };
  }

  public recordEvent(params: {
    type: LiveMarketplaceEvent['type'];
    product: StoredProduct;
    message: string;
  }) {
    const evt: LiveMarketplaceEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: params.type,
      productId: params.product._id,
      productName: params.product.name,
      productImage: params.product.images[0] || '/assets/products/smartphone.svg',
      price: params.product.price,
      message: params.message,
      timestamp: new Date().toISOString()
    };
    this.recentEvents.unshift(evt);
    if (this.recentEvents.length > 25) {
      this.recentEvents.length = 25;
    }
    this.broadcast({ type: 'activity:event', payload: evt });
  }

  public broadcastProductUpdate(productId: string) {
    const product = store.db.products.find((p) => p._id === productId);
    if (!product) return;
    this.broadcast({
      type: 'product:updated',
      payload: {
        product: this.enrichProduct(product),
        snapshot: this.getLiveSnapshot()
      }
    });
  }

  public broadcastCatalogChange(action: 'created' | 'deleted', productId: string, product?: StoredProduct) {
    this.broadcast({
      type: 'catalog:changed',
      payload: {
        action,
        productId,
        product: product ? this.enrichProduct(product) : undefined,
        snapshot: this.getLiveSnapshot()
      }
    });
  }

  private sendToSocket(ws: WebSocket, data: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  private broadcast(data: unknown) {
    if (!this.wss) return;
    const serialized = JSON.stringify(data);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }
}

export const realtimeHub = new RealtimeMarketplaceHub();
