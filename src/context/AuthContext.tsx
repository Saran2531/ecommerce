import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, SellerProfile, DeliveryPartner, NotificationItem } from '../types/index.ts';
import { authService } from '../services/api.ts';
import { getAuthToken, setAuthToken, clearAuthToken } from '../utils/tokenMemory.ts';

interface AuthContextType {
  user: User | null;
  sellerProfile: SellerProfile | null;
  deliveryProfile: DeliveryPartner | null;
  notifications: NotificationItem[];
  unreadCount: number;
  isAuthenticated: boolean;
  loading: boolean;
  needsAdminClaim: boolean;
  adminEmailHint: string;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string; user?: User }>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'customer' | 'seller';
    storeName?: string;
    gstin?: string;
    businessAddress?: string;
  }) => Promise<{ success: boolean; message?: string; user?: User }>;
  claimAdmin: (password: string, name?: string) => Promise<{ success: boolean; message?: string; user?: User }>;
  refreshAdminStatus: () => Promise<void>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [deliveryProfile, setDeliveryProfile] = useState<DeliveryPartner | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsAdminClaim, setNeedsAdminClaim] = useState(false);
  const [adminEmailHint, setAdminEmailHint] = useState('admin@bazaarkart.in');

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await authService.getAdminStatus();
      if (res.success) {
        setNeedsAdminClaim(res.needsAdminClaim);
        if (res.adminEmail) setAdminEmailHint(res.adminEmail);
      }
    } catch {
      // ignore status check errors
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setNotifications([]);
      return;
    }
    try {
      const res = await authService.getNotifications();
      if (res.success) setNotifications(res.notifications);
    } catch {
      // ignore
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setSellerProfile(null);
      setDeliveryProfile(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authService.getProfile();
      if (res.success && res.user) {
        setUser(res.user);
        setSellerProfile(res.sellerProfile || null);
        setDeliveryProfile(res.deliveryProfile || null);
        await refreshNotifications();
      }
    } catch {
      clearAuthToken();
      setUser(null);
      setSellerProfile(null);
      setDeliveryProfile(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshProfile();
    refreshAdminStatus();
  }, [refreshProfile, refreshAdminStatus]);

  const login = async (email: string, password: string) => {
    try {
      const res = await authService.login({ email, password });
      if (res.success && res.token) {
        setAuthToken(res.token);
        setUser(res.user);
        setSellerProfile(res.sellerProfile || null);
        setDeliveryProfile(res.deliveryProfile || null);
        await refreshProfile();
        return { success: true, user: res.user };
      }
      return { success: false, message: res.message || 'Sign in failed.' };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      return { success: false, message: msg || 'Invalid email or password.' };
    }
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'customer' | 'seller';
    storeName?: string;
    gstin?: string;
    businessAddress?: string;
  }) => {
    try {
      const res = await authService.register(payload);
      if (res.success && res.token) {
        setAuthToken(res.token);
        setUser(res.user);
        setSellerProfile(res.sellerProfile || null);
        await refreshProfile();
        return { success: true, user: res.user };
      }
      return { success: false, message: res.message || 'Registration failed.' };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      return { success: false, message: msg || 'Could not create account.' };
    }
  };

  const claimAdmin = async (password: string, name?: string) => {
    try {
      const res = await authService.claimAdmin({ password, name });
      if (res.success && res.token) {
        setAuthToken(res.token);
        setUser(res.user);
        setNeedsAdminClaim(false);
        await refreshProfile();
        return { success: true, user: res.user };
      }
      return { success: false, message: res.message || 'Could not claim admin access.' };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      return { success: false, message: msg || 'Could not claim admin access.' };
    }
  };

  const logout = () => {
    clearAuthToken();
    setUser(null);
    setSellerProfile(null);
    setDeliveryProfile(null);
    setNotifications([]);
  };

  const markAllNotificationsRead = async () => {
    await authService.markNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        sellerProfile,
        deliveryProfile,
        notifications,
        unreadCount,
        isAuthenticated: !!user,
        loading,
        needsAdminClaim,
        adminEmailHint,
        login,
        register,
        claimAdmin,
        refreshAdminStatus,
        logout,
        refreshNotifications,
        markAllNotificationsRead,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
