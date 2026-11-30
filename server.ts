import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { isIP } from 'node:net';
import cors from 'cors';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { sanitizeInput } from './backend/middleware/authMiddleware.ts';
import { isAllowedOrigin } from './backend/config/cors.ts';
import authRoutes from './backend/routes/authRoutes.ts';
import roomRoutes from './backend/routes/roomRoutes.ts';
import { initSignalingServer } from './backend/services/signalingService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction =
  process.env.NODE_ENV === 'production' ||
  path.basename(process.argv[1] || '') === 'server.js';

// Security Headers — allow camera, microphone, and display-capture inside iframe for WebRTC
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self)');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  const forwardedHost = req.get('x-forwarded-host');
  const requestHost = (forwardedHost || req.get('host') || '').split(',')[0].trim();
  cors({
    origin: (_reqOrigin, callback) => {
      callback(null, isAllowedOrigin(origin, requestHost, PORT));
    },
    credentials: true
  })(req, res, next);
});

app.use(express.json({ limit: '16mb' }));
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
        if (bracketEnd !== -1) candidate = candidate.slice(1, bracketEnd);
      } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
        candidate = candidate.replace(/:\d+$/, '');
      }
      if (isIP(candidate)) return candidate;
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
  max: 800,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientKeyGenerator
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  keyGenerator: clientKeyGenerator,
  message: { success: false, message: 'Too many authentication attempts. Please try again shortly.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/', authLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'Cadence Real-Time Studio API' });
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
      if (req.path.startsWith('/api/')) {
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
  initSignalingServer(httpServer, isAllowedOrigin);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence Studio Server listening on http://localhost:${PORT}`);
  });
}

startServer();
