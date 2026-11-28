import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { LiveMarketplaceEvent, LiveSnapshot, Product } from '../types/index.ts';
import { productService } from '../services/api.ts';

interface RealtimeContextType {
  connected: boolean;
  snapshot: LiveSnapshot;
  liveProductsMap: Record<string, Product>;
  recentEvents: LiveMarketplaceEvent[];
  watchProduct: (productId: string) => void;
  unwatchProduct: (productId: string) => void;
  mergeLiveProduct: (product: Product) => Product;
  refreshLiveSnapshot: () => Promise<void>;
}

const emptySnapshot: LiveSnapshot = {
  connectedShoppers: 0,
  totalUnitsSoldToday: 0,
  totalCartAddsToday: 0,
  trendingProducts: [],
  recentEvents: [],
  serverTime: new Date().toISOString()
};

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<LiveSnapshot>(emptySnapshot);
  const [liveProductsMap, setLiveProductsMap] = useState<Record<string, Product>>({});
  const [recentEvents, setRecentEvents] = useState<LiveMarketplaceEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const watchedIdsRef = useRef<Set<string>>(new Set());
  const reconnectTimerRef = useRef<number | null>(null);

  const applySnapshot = useCallback((next: LiveSnapshot) => {
    setSnapshot(next);
    if (Array.isArray(next.recentEvents)) {
      setRecentEvents(next.recentEvents);
    }
    if (Array.isArray(next.trendingProducts)) {
      setLiveProductsMap((prev) => {
        const updated = { ...prev };
        for (const p of next.trendingProducts) {
          updated[p._id] = p;
        }
        return updated;
      });
    }
  }, []);

  const refreshLiveSnapshot = useCallback(async () => {
    try {
      const res = await productService.getLiveTrending();
      if (res.success) {
        applySnapshot({
          connectedShoppers: res.connectedShoppers,
          totalUnitsSoldToday: res.totalUnitsSoldToday,
          totalCartAddsToday: res.totalCartAddsToday,
          trendingProducts: res.trendingProducts,
          recentEvents: res.recentEvents,
          serverTime: res.serverTime
        });
      }
    } catch {
      // Initial HTTP fallback fails silently if offline
    }
  }, [applySnapshot]);

  useEffect(() => {
    refreshLiveSnapshot();
  }, [refreshLiveSnapshot]);

  useEffect(() => {
    let disposed = false;

    const connectWs = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (disposed) {
            ws.close();
            return;
          }
          setConnected(true);
          // Re-subscribe to any watched products after reconnect
          for (const productId of watchedIdsRef.current) {
            ws.send(JSON.stringify({ type: 'product:watch', productId }));
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data) as {
              type: string;
              payload?: unknown;
            };
            if (msg.type === 'init' && msg.payload) {
              applySnapshot(msg.payload as LiveSnapshot);
            } else if (msg.type === 'product:updated' && msg.payload) {
              const payload = msg.payload as { product: Product; snapshot?: LiveSnapshot };
              if (payload.product) {
                setLiveProductsMap((prev) => ({
                  ...prev,
                  [payload.product._id]: payload.product
                }));
              }
              if (payload.snapshot) {
                applySnapshot(payload.snapshot);
              }
            } else if (msg.type === 'catalog:changed' && msg.payload) {
              const payload = msg.payload as {
                action: 'created' | 'deleted';
                productId: string;
                product?: Product;
                snapshot?: LiveSnapshot;
              };
              setLiveProductsMap((prev) => {
                const next = { ...prev };
                if (payload.action === 'deleted') {
                  delete next[payload.productId];
                } else if (payload.product) {
                  next[payload.product._id] = payload.product;
                }
                return next;
              });
              if (payload.snapshot) {
                applySnapshot(payload.snapshot);
              }
            } else if (msg.type === 'activity:event' && msg.payload) {
              const evt = msg.payload as LiveMarketplaceEvent;
              setRecentEvents((prev) => {
                if (prev.some((e) => e.id === evt.id)) return prev;
                return [evt, ...prev].slice(0, 12);
              });
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          setConnected(false);
          if (!disposed) {
            reconnectTimerRef.current = window.setTimeout(connectWs, 2500);
          }
        };

        ws.onerror = () => {
          setConnected(false);
        };
      } catch {
        setConnected(false);
      }
    };

    connectWs();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [applySnapshot]);

  const watchProduct = useCallback((productId: string) => {
    if (!productId) return;
    watchedIdsRef.current.add(productId);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'product:watch', productId }));
    }
  }, []);

  const unwatchProduct = useCallback((productId: string) => {
    if (!productId) return;
    watchedIdsRef.current.delete(productId);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'product:unwatch', productId }));
    }
  }, []);

  const mergeLiveProduct = useCallback(
    (product: Product): Product => {
      return liveProductsMap[product._id] ? { ...product, ...liveProductsMap[product._id] } : product;
    },
    [liveProductsMap]
  );

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        snapshot,
        liveProductsMap,
        recentEvents,
        watchProduct,
        unwatchProduct,
        mergeLiveProduct,
        refreshLiveSnapshot
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used within RealtimeProvider');
  return ctx;
};
