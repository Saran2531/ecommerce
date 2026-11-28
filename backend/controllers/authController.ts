import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { store, StoredUser, StoredSeller } from '../config/db.ts';
import { generateToken, AuthRequest } from '../middleware/authMiddleware.ts';
import { pushNotification } from '../services/notificationService.ts';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getConfiguredAdminPasscode(): string | undefined {
  const raw = process.env.ADMIN_PASSCODE?.trim();
  return raw && raw.length > 0 ? raw : undefined;
}

export const getAdminClaimStatus = (_req: Request, res: Response): void => {
  const envPasscode = getConfiguredAdminPasscode();
  const adminUser = store.db.users.find((u) => u.role === 'admin');
  const hasClaimedHash = Boolean(store.db.adminPasswordHash || (adminUser && adminUser.password));
  res.status(200).json({
    success: true,
    needsAdminClaim: !envPasscode && !hasClaimedHash,
    envConfigured: Boolean(envPasscode),
    adminEmail: adminUser?.email || 'admin@bazaarkart.in'
  });
};

export const claimAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const envPasscode = getConfiguredAdminPasscode();
    const adminUser = store.db.users.find((u) => u.role === 'admin');
    const hasClaimedHash = Boolean(store.db.adminPasswordHash || (adminUser && adminUser.password));

    if (envPasscode || hasClaimedHash) {
      res.status(409).json({
        success: false,
        message: 'Admin access has already been configured. Please sign in with your admin credentials.'
      });
      return;
    }

    const { password, name } = req.body;
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({
        success: false,
        message: 'Admin password must be between 8 and 128 characters.'
      });
      return;
    }

    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash(password, salt);

    let targetAdmin = adminUser;
    if (!targetAdmin) {
      targetAdmin = {
        _id: 'usr-admin-1',
        name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 100) : 'Marketplace Admin',
        email: 'admin@bazaarkart.in',
        password: hashed,
        role: 'admin',
        phone: '',
        isActive: true,
        createdAt: new Date().toISOString()
      };
      store.db.users.push(targetAdmin);
    } else {
      if (typeof name === 'string' && name.trim()) {
        targetAdmin.name = name.trim().slice(0, 100);
      }
      targetAdmin.password = hashed;
    }

    store.db.adminPasswordHash = hashed;
    store.save();

    const token = generateToken(targetAdmin._id, targetAdmin.role);
    const { password: _, ...safeUser } = targetAdmin;

    res.status(201).json({
      success: true,
      message: 'Admin credentials claimed successfully.',
      token,
      user: safeUser
    });
  } catch {
    res.status(500).json({ success: false, message: 'Could not complete admin setup.' });
  }
};

export const registerUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, role, storeName, gstin, businessAddress } = req.body;

    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
      return;
    }

    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 100) {
      res.status(400).json({ success: false, message: 'Please provide a valid full name (max 100 characters).' });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ success: false, message: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const emailNormalized = email.toLowerCase().trim();
    if (emailNormalized.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalized)) {
      res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
      return;
    }

    if (store.db.users.some((u) => u.email.toLowerCase() === emailNormalized)) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    // Public self-registration only permits customer or pending seller (never admin or delivery)
    const targetRole = role === 'seller' ? 'seller' : 'customer';
    if (targetRole === 'seller' && (typeof storeName !== 'string' || !storeName.trim() || typeof gstin !== 'string' || !gstin.trim())) {
      res.status(400).json({ success: false, message: 'Store name and GSTIN are required for seller registration.' });
      return;
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser: StoredUser = {
      _id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name: cleanName,
      email: emailNormalized,
      password: hashedPassword,
      role: targetRole,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 25) : '',
      isActive: true,
      createdAt: new Date().toISOString()
    };

    store.db.users.push(newUser);

    let sellerProfile: StoredSeller | undefined;
    if (targetRole === 'seller') {
      sellerProfile = {
        _id: `seller-${Date.now()}`,
        user: newUser._id,
        storeName: String(storeName).trim().slice(0, 120),
        gstin: String(gstin).trim().toUpperCase().slice(0, 20),
        businessEmail: emailNormalized,
        phone: newUser.phone || '+91 90000 00000',
        address: typeof businessAddress === 'string' && businessAddress.trim() ? businessAddress.trim().slice(0, 250) : 'India',
        approvalStatus: 'pending',
        commissionRate: store.db.platformCommissionRate,
        createdAt: new Date().toISOString()
      };
      store.db.sellers.push(sellerProfile);
    }

    store.save();
    pushNotification(
      newUser._id,
      'Welcome to BazaarKart',
      targetRole === 'seller'
        ? 'Your seller account has been submitted for admin approval.'
        : 'Your BazaarKart account is ready. Enjoy shopping in INR with fast delivery.',
      'system'
    );

    const token = generateToken(newUser._id, newUser.role);
    const { password: _, ...safeUser } = newUser;

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: safeUser,
      sellerProfile
    });
  } catch {
    res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};

export const loginUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ success: false, message: 'Email and password are required.' });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = store.db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ success: false, message: 'This account has been deactivated by an administrator.' });
      return;
    }

    let valid = false;
    if (user.role === 'admin') {
      const envPasscode = getConfiguredAdminPasscode();
      if (envPasscode) {
        // Environment ADMIN_PASSCODE always overrides any claimed fallback hash
        valid = constantTimeStringEqual(sha256Hex(password), sha256Hex(envPasscode));
      } else {
        const storedHash = store.db.adminPasswordHash || user.password;
        if (!storedHash) {
          res.status(403).json({
            success: false,
            message: 'Admin setup has not been completed yet. Please claim admin access first.'
          });
          return;
        }
        valid = await bcrypt.compare(password, storedHash);
      }
    } else {
      if (!user.password) {
        res.status(401).json({ success: false, message: 'Invalid email or password.' });
        return;
      }
      valid = await bcrypt.compare(password, user.password);
    }

    if (!valid) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const token = generateToken(user._id, user.role);
    const { password: _, ...safeUser } = user;
    const sellerProfile = user.role === 'seller' ? store.db.sellers.find((s) => s.user === user._id) : undefined;
    const deliveryProfile =
      user.role === 'delivery' ? store.db.deliveryPartners.find((d) => d.user === user._id) : undefined;

    res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: safeUser,
      sellerProfile,
      deliveryProfile
    });
  } catch {
    res.status(500).json({ success: false, message: 'Login failed.' });
  }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      res.status(400).json({ success: false, message: 'Email address is required.' });
      return;
    }

    const user = store.db.users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
    if (user && user.role !== 'admin') {
      const rawToken = crypto.randomBytes(16).toString('hex');
      user.resetToken = sha256Hex(rawToken);
      user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      user.resetAttempts = 0;
      store.save();
    }

    // Always return uniform response without disclosing account existence or reset code
    res.status(200).json({
      success: true,
      message: 'If an account matches that email address, password reset instructions have been issued.'
    });
  } catch {
    res.status(500).json({ success: false, message: 'Could not process reset request.' });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (typeof email !== 'string' || typeof resetCode !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ success: false, message: 'Email, reset code, and new password are required.' });
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ success: false, message: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const user = store.db.users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
    if (!user || !user.resetToken || !user.resetTokenExpiry) {
      res.status(400).json({ success: false, message: 'Invalid or expired reset code.' });
      return;
    }

    if (new Date(user.resetTokenExpiry).getTime() < Date.now()) {
      user.resetToken = undefined;
      user.resetTokenExpiry = undefined;
      user.resetAttempts = 0;
      store.save();
      res.status(400).json({ success: false, message: 'Reset code has expired.' });
      return;
    }

    const candidateHash = sha256Hex(resetCode.trim());
    if (!constantTimeStringEqual(user.resetToken, candidateHash)) {
      user.resetAttempts = (user.resetAttempts || 0) + 1;
      if (user.resetAttempts >= 5) {
        user.resetToken = undefined;
        user.resetTokenExpiry = undefined;
        user.resetAttempts = 0;
      }
      store.save();
      res.status(400).json({ success: false, message: 'Invalid or expired reset code.' });
      return;
    }

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    user.resetAttempts = 0;
    store.save();

    res.status(200).json({ success: true, message: 'Password updated successfully. You can now sign in.' });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
};

export const getProfile = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authorized.' });
    return;
  }
  const sellerProfile =
    req.user.role === 'seller' ? store.db.sellers.find((s) => s.user === req.user?._id) : undefined;
  const deliveryProfile =
    req.user.role === 'delivery' ? store.db.deliveryPartners.find((d) => d.user === req.user?._id) : undefined;

  res.status(200).json({ success: true, user: req.user, sellerProfile, deliveryProfile });
};

export const updateProfile = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authorized.' });
    return;
  }
  const user = store.db.users.find((u) => u._id === req.user?._id);
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    user.name = req.body.name.trim().slice(0, 100);
  }
  if (typeof req.body.phone === 'string') {
    user.phone = req.body.phone.trim().slice(0, 25);
  }
  store.save();

  const { password: _, ...safeUser } = user;
  res.status(200).json({ success: true, message: 'Profile updated.', user: safeUser });
};

export const getNotifications = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authorized.' });
    return;
  }
  const notifications = store.db.notifications.filter((n) => n.user === req.user?._id);
  res.status(200).json({ success: true, notifications });
};

export const markNotificationsRead = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Not authorized.' });
    return;
  }
  for (const n of store.db.notifications) {
    if (n.user === req.user._id) n.isRead = true;
  }
  store.save();
  res.status(200).json({ success: true, message: 'Notifications marked as read.' });
};
