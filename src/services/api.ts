import axios from 'axios';
import { getAuthToken } from '../utils/tokenMemory.ts';
import {
  User,
  SellerProfile,
  DeliveryPartner,
  Category,
  Product,
  Review,
  CartState,
  Address,
  Order,
  NotificationItem,
  Coupon,
  Complaint,
  LiveSnapshot
} from '../types/index.ts';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authService = {
  async getAdminStatus() {
    const res = await api.get('/auth/admin-status');
    return res.data as {
      success: boolean;
      needsAdminClaim: boolean;
      envConfigured: boolean;
      adminEmail: string;
    };
  },
  async claimAdmin(payload: { password: string; name?: string }) {
    const res = await api.post('/auth/claim-admin', payload);
    return res.data as { success: boolean; token: string; user: User; message: string };
  },
  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: 'customer' | 'seller';
    storeName?: string;
    gstin?: string;
    businessAddress?: string;
  }) {
    const res = await api.post('/auth/register', payload);
    return res.data as { success: boolean; token: string; user: User; sellerProfile?: SellerProfile; message: string };
  },
  async login(payload: { email: string; password: string }) {
    const res = await api.post('/auth/login', payload);
    return res.data as {
      success: boolean;
      token: string;
      user: User;
      sellerProfile?: SellerProfile;
      deliveryProfile?: DeliveryPartner;
      message: string;
    };
  },
  async forgotPassword(email: string) {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data as { success: boolean; message: string };
  },
  async resetPassword(payload: { email: string; resetCode: string; newPassword: string }) {
    const res = await api.post('/auth/reset-password', payload);
    return res.data as { success: boolean; message: string };
  },
  async getProfile() {
    const res = await api.get('/auth/profile');
    return res.data as {
      success: boolean;
      user: User;
      sellerProfile?: SellerProfile;
      deliveryProfile?: DeliveryPartner;
    };
  },
  async updateProfile(payload: { name: string; phone: string }) {
    const res = await api.put('/auth/profile', payload);
    return res.data as { success: boolean; user: User; message: string };
  },
  async getNotifications() {
    const res = await api.get('/auth/notifications');
    return res.data as { success: boolean; notifications: NotificationItem[] };
  },
  async markNotificationsRead() {
    const res = await api.put('/auth/notifications/read');
    return res.data as { success: boolean };
  }
};

export const productService = {
  async getCategories() {
    const res = await api.get('/products/categories');
    return res.data as { success: boolean; categories: Category[] };
  },
  async getLiveTrending() {
    const res = await api.get('/products/live-trending');
    return res.data as { success: boolean } & LiveSnapshot;
  },
  async getSuggestions(q: string) {
    const res = await api.get('/products/suggestions', { params: { q } });
    return res.data as {
      success: boolean;
      suggestions: { _id: string; name: string; category: string; brand: string; price: number; image: string }[];
    };
  },
  async getProducts(params?: {
    search?: string;
    category?: string;
    brand?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    sort?: string;
    trending?: boolean;
    bestSeller?: boolean;
    inStock?: boolean;
    page?: number;
    limit?: number;
  }) {
    const res = await api.get('/products', { params });
    return res.data as {
      success: boolean;
      total: number;
      page: number;
      totalPages: number;
      brands: string[];
      products: Product[];
    };
  },
  async getProductById(id: string) {
    const res = await api.get(`/products/${id}`);
    return res.data as { success: boolean; product: Product; reviews: Review[] };
  },
  async addReview(productId: string, payload: { rating: number; comment: string }) {
    const res = await api.post(`/products/${productId}/reviews`, payload);
    return res.data as { success: boolean; review: Review; product: Product; message: string };
  },
  async createProduct(payload: Partial<Product>) {
    const res = await api.post('/products', payload);
    return res.data as { success: boolean; product: Product; message: string };
  },
  async updateProduct(id: string, payload: Partial<Product>) {
    const res = await api.put(`/products/${id}`, payload);
    return res.data as { success: boolean; product: Product; message: string };
  },
  async deleteProduct(id: string) {
    const res = await api.delete(`/products/${id}`);
    return res.data as { success: boolean; message: string };
  }
};

export const cartService = {
  async getCart() {
    const res = await api.get('/cart');
    return res.data as { success: boolean; cart: CartState };
  },
  async addToCart(productId: string, quantity = 1) {
    const res = await api.post('/cart', { productId, quantity });
    return res.data as { success: boolean; cart: CartState; message: string };
  },
  async updateQuantity(productId: string, quantity: number) {
    const res = await api.put(`/cart/${productId}`, { quantity });
    return res.data as { success: boolean; cart: CartState };
  },
  async removeItem(productId: string) {
    const res = await api.delete(`/cart/${productId}`);
    return res.data as { success: boolean; cart: CartState };
  },
  async clearCart() {
    const res = await api.delete('/cart');
    return res.data as { success: boolean; cart: CartState };
  },
  async applyCoupon(code: string) {
    const res = await api.post('/cart/apply-coupon', { code });
    return res.data as { success: boolean; cart: CartState; message: string };
  }
};

export const wishlistService = {
  async getWishlist() {
    const res = await api.get('/wishlist');
    return res.data as { success: boolean; productIds: string[]; products: Product[] };
  },
  async toggle(productId: string) {
    const res = await api.post(`/wishlist/${productId}`);
    return res.data as { success: boolean; added: boolean; message: string; productIds: string[]; products: Product[] };
  }
};

export const addressService = {
  async getAddresses() {
    const res = await api.get('/addresses');
    return res.data as { success: boolean; addresses: Address[] };
  },
  async createAddress(payload: Omit<Address, '_id' | 'user'>) {
    const res = await api.post('/addresses', payload);
    return res.data as { success: boolean; address: Address; message: string };
  },
  async deleteAddress(id: string) {
    const res = await api.delete(`/addresses/${id}`);
    return res.data as { success: boolean };
  }
};

export const orderService = {
  async createRazorpayOrder(items: { product: string; quantity: number }[], couponCode?: string) {
    const res = await api.post('/orders/razorpay/create', { items, couponCode });
    return res.data as {
      success: boolean;
      keyId: string;
      razorpayOrderId: string;
      amountPaise: number;
      amountInr: number;
    };
  },
  async placeOrder(payload: {
    items: { product: string; quantity: number }[];
    shippingAddress: Omit<Address, '_id' | 'user' | 'isDefault'>;
    paymentMethod: 'Razorpay' | 'COD';
    couponCode?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }) {
    const res = await api.post('/orders', payload);
    return res.data as { success: boolean; order: Order; message: string };
  },
  async getMyOrders() {
    const res = await api.get('/orders/my');
    return res.data as { success: boolean; orders: Order[] };
  },
  async cancelOrder(orderId: string) {
    const res = await api.put(`/orders/${orderId}/cancel`);
    return res.data as { success: boolean; order: Order; message: string };
  },
  async requestReturn(orderId: string, reason: string) {
    const res = await api.post(`/orders/${orderId}/return`, { reason });
    return res.data as { success: boolean; order: Order; message: string };
  },
  async getMyComplaints() {
    const res = await api.get('/complaints/my');
    return res.data as { success: boolean; complaints: Complaint[] };
  },
  async createComplaint(payload: { orderId?: string; subject: string; description: string }) {
    const res = await api.post('/complaints', payload);
    return res.data as { success: boolean; complaint: Complaint; message: string };
  }
};

export const sellerService = {
  async getDashboard() {
    const res = await api.get('/seller/dashboard');
    return res.data as {
      success: boolean;
      seller: SellerProfile;
      analytics: {
        totalProducts: number;
        lowStockCount: number;
        totalOrders: number;
        unitsSold: number;
        grossRevenue: number;
        commissionDeducted: number;
        netEarnings: number;
      };
      products: Product[];
      orders: Order[];
    };
  },
  async updateOrderStatus(orderId: string, status: string) {
    const res = await api.put(`/seller/orders/${orderId}/status`, { status });
    return res.data as { success: boolean; order: Order; message: string };
  },
  async uploadImage(imageData: string, fileName: string) {
    const res = await api.post('/seller/upload-image', { imageData, fileName });
    return res.data as { success: boolean; url: string };
  }
};

export const adminService = {
  async getDashboard() {
    const res = await api.get('/admin/dashboard');
    return res.data as {
      success: boolean;
      analytics: {
        totalCustomers: number;
        totalSellers: number;
        pendingSellers: number;
        totalProducts: number;
        totalOrders: number;
        totalRevenue: number;
        platformCommissionRate: number;
        platformCommissionEarned: number;
      };
      customers: User[];
      sellers: SellerProfile[];
      deliveryPartners: DeliveryPartner[];
      orders: Order[];
      categories: Category[];
      coupons: Coupon[];
      complaints: Complaint[];
    };
  },
  async toggleUser(userId: string) {
    const res = await api.put(`/admin/users/${userId}/toggle`);
    return res.data as { success: boolean; isActive: boolean };
  },
  async updateSellerApproval(sellerId: string, status: 'approved' | 'rejected' | 'pending') {
    const res = await api.put(`/admin/sellers/${sellerId}/approval`, { status });
    return res.data as { success: boolean; seller: SellerProfile };
  },
  async updateOrder(orderId: string, payload: { orderStatus?: string; deliveryPartnerId?: string; refundStatus?: string }) {
    const res = await api.put(`/admin/orders/${orderId}`, payload);
    return res.data as { success: boolean; order: Order };
  },
  async createCategory(payload: { name: string; description: string }) {
    const res = await api.post('/admin/categories', payload);
    return res.data as { success: boolean; category: Category };
  },
  async deleteCategory(id: string) {
    const res = await api.delete(`/admin/categories/${id}`);
    return res.data as { success: boolean };
  },
  async createCoupon(payload: { code: string; discountType: 'percent' | 'flat'; discountValue: number; minOrderAmount: number; maxDiscount: number; daysValid: number }) {
    const res = await api.post('/admin/coupons', payload);
    return res.data as { success: boolean; coupon: Coupon };
  },
  async deleteCoupon(id: string) {
    const res = await api.delete(`/admin/coupons/${id}`);
    return res.data as { success: boolean };
  },
  async updateComplaint(id: string, payload: { status: string; adminNote: string }) {
    const res = await api.put(`/admin/complaints/${id}`, payload);
    return res.data as { success: boolean; complaint: Complaint };
  },
  async updateCommission(rate: number) {
    const res = await api.put('/admin/commission', { rate });
    return res.data as { success: boolean; rate: number };
  }
};

export const deliveryService = {
  async getDashboard() {
    const res = await api.get('/delivery/dashboard');
    return res.data as { success: boolean; partner: DeliveryPartner; orders: Order[] };
  },
  async updateStatus(orderId: string, action: 'pickup' | 'out_for_delivery' | 'delivered') {
    const res = await api.put(`/delivery/orders/${orderId}/status`, { action });
    return res.data as { success: boolean; order: Order; partner: DeliveryPartner };
  }
};

export const aiService = {
  async naturalSearch(query: string) {
    const res = await api.post('/ai/search', { query });
    return res.data as {
      success: boolean;
      intent: { keywords: string[]; category?: string; maxPrice?: number; minPrice?: number; summary: string };
      products: Product[];
    };
  },
  async askAssistant(message: string) {
    const res = await api.post('/ai/assistant', { message });
    return res.data as { success: boolean; reply: string; products: Product[] };
  },
  async getRecommendations(recentIds: string[]) {
    const res = await api.get('/ai/recommendations', { params: { recent: recentIds.join(',') } });
    return res.data as { success: boolean; products: Product[] };
  },
  async getSimilarProducts(productId: string) {
    const res = await api.get(`/ai/similar/${productId}`);
    return res.data as { success: boolean; products: Product[] };
  }
};

export default api;
