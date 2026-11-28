import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { isIP } from 'node:net';
import cors from 'cors';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { connectDB } from './backend/config/db.ts';
import { sanitizeInput } from './backend/middleware/authMiddleware.ts';
import { realtimeHub } from './backend/services/realtimeService.ts';
import authRoutes from './backend/routes/authRoutes.ts';
import productRoutes from './backend/routes/productRoutes.ts';
import cartRoutes from './backend/routes/cartRoutes.ts';
import orderRoutes from './backend/routes/orderRoutes.ts';
import {
  wishlistRouter,
  addressRouter,
  complaintRouter,
  sellerRouter,
  adminRouter,
  deliveryRouter,
  aiRouter
} from './backend/routes/marketplaceRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Security Headers (omit X-Frame-Options to preserve iframe embedding)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

function isAllowedOrigin(origin: string, req: Request): boolean {
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      return false;
    }

    const appUrl = process.env.APP_URL?.trim();
    if (appUrl) {
      try {
        if (parsedOrigin.origin === new URL(appUrl).origin) {
          return true;
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    const forwardedHost = req.get('x-forwarded-host');
    const requestHost = (forwardedHost || req.get('host') || '').split(',')[0].trim();
    if (requestHost && parsedOrigin.host === requestHost) {
      return true;
    }

    if (
      (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1') &&
      (!parsedOrigin.port || parsedOrigin.port === String(PORT))
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  cors({
    origin: (_reqOrigin, callback) => {
      if (isAllowedOrigin(origin, req)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true
  })(req, res, next);
});

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeInput);

function extractClientIp(req: Request): string {
  const forwardedHeader = req.headers.forwarded;
  const forwardedValue = Array.isArray(forwardedHeader)
    ? forwardedHeader[0]
    : forwardedHeader;

  if (forwardedValue) {
    const match = forwardedValue.match(/(?:^|[;,])\s*for=("[^"]+"|[^;,\s]+)/i);
    if (match?.[1]) {
      let candidate = match[1].replace(/^"|"$/g, '').trim();
      if (candidate.startsWith('[')) {
        const bracketEnd = candidate.indexOf(']');
        if (bracketEnd !== -1) {
          candidate = candidate.slice(1, bracketEnd);
        }
      } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
        candidate = candidate.replace(/:\d+$/, '');
      }
      if (isIP(candidate)) {
        return candidate;
      }
    }
  }

  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

const clientKeyGenerator = (req: Request): string => {
  const ip = extractClientIp(req) || req.ip || '127.0.0.1';
  return ipKeyGenerator(ip);
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientKeyGenerator
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: clientKeyGenerator,
  message: { success: false, message: 'Too many authentication attempts. Please try again shortly.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/', authLimiter);

// Connect Database
connectDB();

// Serve generated & uploaded assets
app.use('/src/assets/images', express.static(path.resolve(__dirname, 'src', 'assets', 'images')));
app.use('/assets', express.static(path.resolve(__dirname, 'public', 'assets')));
app.use(
  '/uploads',
  express.static(path.resolve(__dirname, 'backend', 'uploads'), {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
    }
  })
);

// REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wishlist', wishlistRouter);
app.use('/api/addresses', addressRouter);
app.use('/api/complaints', complaintRouter);
app.use('/api/seller', sellerRouter);
app.use('/api/admin', adminRouter);
app.use('/api/delivery', deliveryRouter);
app.use('/api/ai', aiRouter);

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'BazaarKart Marketplace API' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/') || req.path.startsWith('/assets/')) {
        res.status(404).json({ success: false, message: 'Not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]:', err);
    res.status(500).json({ success: false, message: 'Unexpected server error.' });
  });

  const httpServer = http.createServer(app);
  realtimeHub.init(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BazaarKart Marketplace Server listening on http://localhost:${PORT}`);
  });
}

startServer();
