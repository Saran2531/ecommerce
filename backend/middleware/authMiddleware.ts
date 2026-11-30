import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { store, StoredUser } from '../config/db.ts';
import { getCorsOrigins } from '../config/cors.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export const SESSION_COOKIE_NAME = 'cadence_session';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: StoredUser;
  authMethod?: 'bearer' | 'cookie';
}

export function signAuthToken(user: StoredUser): string {
  const payload: JwtPayload = {
    sub: user._id,
    email: user.email,
    name: user.name
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d', algorithm: 'HS256' });
}

export function verifyAuthToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (typeof decoded === 'object' && decoded && typeof decoded.sub === 'string') {
      return decoded as JwtPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function setSessionCookie(res: Response, token: string): void {
  const maxAge = 7 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isSameOriginForCsrf(req: Request): boolean {
  const origin = req.headers.origin;
  const xRequestedWith = req.headers['x-requested-with'];
  const forwardedHost = req.get('x-forwarded-host');
  const host = (forwardedHost || req.get('host') || '').split(',')[0].trim();

  if (origin) {
    try {
      const parsed = new URL(origin);
      if (host && parsed.host === host) return true;
      const appUrl = process.env.APP_URL?.trim();
      if (appUrl && parsed.origin === new URL(appUrl).origin) return true;
      if (getCorsOrigins().includes(parsed.origin)) return true;
    } catch {
      return false;
    }
    return false;
  }

  return xRequestedWith === 'XMLHttpRequest';
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  let token: string | null = null;
  let method: 'bearer' | 'cookie' | null = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
    method = 'bearer';
  } else {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      method = 'cookie';
    }
  }

  if (!token || !method) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  // Enforce CSRF check on mutating cookie-only requests
  if (
    method === 'cookie' &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !isSameOriginForCsrf(req)
  ) {
    res.status(403).json({ success: false, message: 'Cross-origin request rejected.' });
    return;
  }

  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ success: false, message: 'Session expired or invalid.' });
    return;
  }

  const user = store.db.users.find((u) => u._id === decoded.sub);
  if (!user) {
    res.status(401).json({ success: false, message: 'Account not found.' });
    return;
  }

  req.user = user;
  req.authMethod = method;
  next();
}

function cleanValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(cleanValue);
  }
  if (val && typeof val === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(val as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.startsWith('$')) {
        continue;
      }
      cleaned[key] = cleanValue(v);
    }
    return cleaned;
  }
  return val;
}

export function sanitizeInput(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanValue(req.body);
  }
  next();
}
