export type UserRole = 'customer' | 'seller' | 'admin' | 'delivery';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  isActive: boolean;
  createdAt?: string;
}

export interface SellerProfile {
  _id: string;
  user: string;
  storeName: string;
  gstin: string;
  businessEmail: string;
  phone: string;
  address: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  commissionRate: number;
}

export interface DeliveryPartner {
  _id: string;
  user: string;
  name: string;
  phone: string;
  vehicleType: string;
  vehicleNumber: string;
  zone: string;
  isAvailable: boolean;
  completedDeliveries: number;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  images: string[];
  category: string;
  brand: string;
  mrp: number;
  price: number;
  stock: number;
  seller: string;
  sellerName: string;
  specifications: Record<string, string>;
  rating: number;
  numReviews: number;
  isAvailable: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  unitsSoldToday?: number;
  cartAddsToday?: number;
  viewsCount?: number;
  activeViewers?: number;
  trendScore?: number;
  lastActivityAt?: string;
  lastEventLabel?: string;
  createdAt: string;
}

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

export interface LiveSnapshot {
  connectedShoppers: number;
  totalUnitsSoldToday: number;
  totalCartAddsToday: number;
  trendingProducts: Product[];
  recentEvents: LiveMarketplaceEvent[];
  serverTime: string;
}

export interface Review {
  _id: string;
  product: string;
  user: string;
  userName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface CartItem {
  product: {
    _id: string;
    name: string;
    brand: string;
    category: string;
    image: string;
    mrp: number;
    price: number;
    stock: number;
    isAvailable: boolean;
  };
  quantity: number;
}

export interface CartState {
  _id: string;
  items: CartItem[];
  totalItems: number;
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  couponCode?: string;
  couponDiscount: number;
  shippingCharge: number;
  totalAmount: number;
  freeDeliveryThreshold: number;
}

export interface Address {
  _id: string;
  user: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  label: 'Home' | 'Work' | 'Other';
  isDefault: boolean;
}

export type OrderLifecycleStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned';

export interface Order {
  _id: string;
  user: string;
  orderItems: {
    product: string;
    seller: string;
    name: string;
    image: string;
    mrp: number;
    price: number;
    quantity: number;
  }[];
  shippingAddress: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    label: string;
  };
  subtotal: number;
  discount: number;
  shippingCharge: number;
  couponCode?: string;
  totalAmount: number;
  paymentMethod: 'Razorpay' | 'COD';
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  orderStatus: OrderLifecycleStatus;
  trackingHistory: { status: string; note: string; timestamp: string }[];
  deliveryPartner?: string;
  deliveryPartnerName?: string;
  pickupStatus?: 'Pending' | 'Picked Up' | 'In Transit' | 'Delivered';
  returnReason?: string;
  refundStatus: 'None' | 'Initiated' | 'Completed';
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  user: string;
  title: string;
  message: string;
  type: 'order' | 'payment' | 'system' | 'seller';
  isRead: boolean;
  createdAt: string;
}

export interface Coupon {
  _id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isActive: boolean;
  expiresAt: string;
}

export interface Complaint {
  _id: string;
  user: string;
  userName: string;
  orderId?: string;
  subject: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminNote?: string;
  createdAt: string;
}
