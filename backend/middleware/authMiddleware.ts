import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { store, StoredUser, UserRole } from '../config/db.ts';

const configuredJwtSecret = process.env.JWT_SECRET?.trim();
const JWT_SECRET =
  configuredJwtSecret && configuredJwtSecret.length >= 16
    ? configuredJwtSecret
    : crypto.randomBytes(32).toString('hex');

export interface AuthRequest extends Request {
  user?: Omit<StoredUser, 'password'>;
}

export const generateToken = (userId: string, role: UserRole): string => {
  return jwt.sign({ id: userId, role }, JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' });
};

function extractBearerToken(authHeader: string | undefined): string | undefined {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : undefined;
}

export const protect = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const token = extractBearerToken(req.headers.authorization);

  if (!token) {
    res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { id?: unknown; role?: unknown };
    if (typeof decoded.id !== 'string' || !decoded.id) {
      res.status(401).json({ success: false, message: 'Session expired or invalid token.' });
      return;
    }

    const user = store.db.users.find((u) => u._id === decoded.id);

    if (!user) {
      res.status(401).json({ success: false, message: 'Account not found.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ success: false, message: 'Account is suspended. Contact support.' });
      return;
    }

    const { password: _, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Session expired or invalid token.' });
  }
};

export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const token = extractBearerToken(req.headers.authorization);
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { id?: unknown };
      if (typeof decoded.id === 'string' && decoded.id) {
        const user = store.db.users.find((u) => u._id === decoded.id && u.isActive);
        if (user) {
          const { password: _, ...safeUser } = user;
          req.user = safeUser;
        }
      }
    } catch {
      // Ignore invalid optional token
    }
  }
  next();
};

export const authorizeRoles = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}.`
      });
      return;
    }
    next();
  };
};

// Recursively strip keys starting with '$' or containing '.' to prevent MongoDB operator injection
function cleanObject(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(cleanObject);
  }
  if (obj !== null && typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (!key.startsWith('$') && !key.includes('.')) {
        cleaned[key] = cleanObject(value);
      }
    }
    return cleaned;
  }
  return obj;
}

export const sanitizeInput = (req: Request, _res: Response, next: NextFunction): void => {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanObject(req.body);
  }
  next();
};
