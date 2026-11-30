import { Router, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { store, pickAvatarColor } from '../config/db.ts';
import {
  AuthenticatedRequest,
  requireAuth,
  signAuthToken,
  setSessionCookie,
  clearSessionCookie
} from '../middleware/authMiddleware.ts';

const router = Router();

function serializeUser(user: {
  _id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (rawName.length < 2 || rawName.length > 60) {
      res.status(400).json({ success: false, message: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (!EMAIL_RE.test(rawEmail) || rawEmail.length > 120) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
      return;
    }

    const existing = store.db.users.find((u) => u.email === rawEmail);
    if (existing) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(rawPassword, 12);
    const newUser = {
      _id: `usr_${crypto.randomUUID()}`,
      name: rawName,
      email: rawEmail,
      passwordHash,
      avatarColor: pickAvatarColor(rawEmail),
      createdAt: new Date().toISOString()
    };

    store.db.users.push(newUser);
    store.save();

    const token = signAuthToken(newUser);
    setSessionCookie(res, token);

    res.status(201).json({
      success: true,
      token,
      user: serializeUser(newUser)
    });
  } catch {
    res.status(500).json({ success: false, message: 'Unable to create account.' });
  }
});

router.post('/login', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_RE.test(rawEmail) || !rawPassword) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    const user = store.db.users.find((u) => u.email === rawEmail);
    if (!user || !user.passwordHash) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(rawPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken(user);
    setSessionCookie(res, token);

    res.status(200).json({
      success: true,
      token,
      user: serializeUser(user)
    });
  } catch {
    res.status(500).json({ success: false, message: 'Sign-in failed.' });
  }
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const freshToken = signAuthToken(user);
  res.status(200).json({
    success: true,
    token: freshToken,
    user: serializeUser(user)
  });
});

router.post('/logout', (_req: AuthenticatedRequest, res: Response) => {
  clearSessionCookie(res);
  res.status(200).json({ success: true });
});

export default router;
