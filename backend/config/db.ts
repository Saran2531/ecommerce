import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { seedCategories, seedProducts } from '../data/seedData.ts';
import { ensureProductSvgs } from '../utils/generateAssets.ts';

export type UserRole = 'customer' | 'seller' | 'admin' | 'delivery';

export interface StoredUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string;
  isActive: boolean;
  resetToken?: string;
  resetTokenExpiry?: string;
  resetAttempts?: number;
  createdAt: string;
}

export interface StoredSeller {
  _id: string;
  user: string;
  storeName: string;
  gstin: string;
  businessEmail: string;
  phone: string;
  address: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  commissionRate: number;
  createdAt: string;
}

export interface StoredDeliveryPartner {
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

export interface StoredCategory {
  _id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface StoredProduct {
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
  unitsSoldToday: number;
  cartAddsToday: number;
  viewsCount: number;
  trendScore: number;
  lastActivityAt: string;
  lastEventLabel: string;
  createdAt: string;
}

export function computeTrendScore(p: Pick<StoredProduct, 'unitsSoldToday' | 'cartAddsToday' | 'viewsCount' | 'rating' | 'numReviews' | 'isTrending'>): number {
  const raw =
    (p.unitsSoldToday || 0) * 0.65 +
    (p.cartAddsToday || 0) * 0.28 +
    (p.viewsCount || 0) * 0.05 +
    (p.rating || 4.5) * 4.5 +
    Math.min(25, (p.numReviews || 0) * 0.04) +
    (p.isTrending ? 6 : 0);
  return Math.min(99, Math.max(40, Math.round(raw)));
}

export interface StoredCartItem {
  product: string;
  quantity: number;
}

export interface StoredCart {
  _id: string;
  user: string;
  items: StoredCartItem[];
  couponCode?: string;
  updatedAt: string;
}

export interface StoredWishlist {
  _id: string;
  user: string;
  products: string[];
  updatedAt: string;
}

export interface StoredAddress {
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

export interface OrderTrackingEvent {
  status: string;
  note: string;
  timestamp: string;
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

export interface StoredOrderItem {
  product: string;
  seller: string;
  name: string;
  image: string;
  mrp: number;
  price: number;
  quantity: number;
}

export interface StoredOrder {
  _id: string;
  user: string;
  orderItems: StoredOrderItem[];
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
  trackingHistory: OrderTrackingEvent[];
  deliveryPartner?: string;
  deliveryPartnerName?: string;
  pickupStatus?: 'Pending' | 'Picked Up' | 'In Transit' | 'Delivered';
  returnReason?: string;
  refundStatus: 'None' | 'Initiated' | 'Completed';
  createdAt: string;
}

export interface StoredPayment {
  _id: string;
  order: string;
  user: string;
  gateway: 'Razorpay' | 'COD';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amount: number;
  currency: 'INR';
  status: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  verified: boolean;
  createdAt: string;
}

export interface StoredReview {
  _id: string;
  product: string;
  user: string;
  userName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface StoredCoupon {
  _id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isActive: boolean;
  expiresAt: string;
}

export interface StoredNotification {
  _id: string;
  user: string;
  title: string;
  message: string;
  type: 'order' | 'payment' | 'system' | 'seller';
  isRead: boolean;
  createdAt: string;
}

export interface StoredComplaint {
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

export interface MarketplaceDb {
  users: StoredUser[];
  sellers: StoredSeller[];
  deliveryPartners: StoredDeliveryPartner[];
  categories: StoredCategory[];
  products: StoredProduct[];
  carts: StoredCart[];
  wishlists: StoredWishlist[];
  addresses: StoredAddress[];
  orders: StoredOrder[];
  payments: StoredPayment[];
  reviews: StoredReview[];
  coupons: StoredCoupon[];
  notifications: StoredNotification[];
  complaints: StoredComplaint[];
  platformCommissionRate: number;
  adminPasswordHash?: string;
  schemaVersion?: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'marketplace_db.json');

class MarketplaceStore {
  private data!: MarketplaceDb;
  private isMongoAtlasConnected = false;

  constructor() {
    ensureProductSvgs();
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.users)) {
          let synced = false;
          const nowIso = new Date().toISOString();
          for (const existing of parsed.products as StoredProduct[]) {
            const seedProd = seedProducts.find((sp) => sp._id === existing._id);
            if (seedProd) {
              if (JSON.stringify(existing.images) !== JSON.stringify(seedProd.images)) {
                existing.images = [...seedProd.images];
                synced = true;
              }
              if (existing.unitsSoldToday === undefined) {
                existing.unitsSoldToday = seedProd.unitsSoldToday;
                existing.cartAddsToday = seedProd.cartAddsToday;
                existing.viewsCount = seedProd.viewsCount;
                existing.trendScore = seedProd.trendScore;
                existing.lastEventLabel = seedProd.lastEventLabel;
                existing.lastActivityAt = nowIso;
                synced = true;
              }
            } else if (existing.unitsSoldToday === undefined) {
              existing.unitsSoldToday = 1;
              existing.cartAddsToday = 2;
              existing.viewsCount = 10;
              existing.trendScore = computeTrendScore(existing);
              existing.lastEventLabel = 'Newly listed';
              existing.lastActivityAt = existing.createdAt || nowIso;
              synced = true;
            }
          }
          if (Array.isArray(parsed.orders)) {
            for (const ord of parsed.orders as StoredOrder[]) {
              for (const item of ord.orderItems) {
                const seedProd = seedProducts.find((sp) => sp._id === item.product);
                if (seedProd && item.image !== seedProd.images[0]) {
                  item.image = seedProd.images[0];
                  synced = true;
                }
              }
            }
          }
          if (!parsed.schemaVersion || parsed.schemaVersion < 2) {
            const legacySeedIds = new Set(['usr-customer-1', 'usr-seller-1', 'usr-seller-2', 'usr-admin-1', 'usr-delivery-1']);
            for (const existingUser of parsed.users as StoredUser[]) {
              if (legacySeedIds.has(existingUser._id) && existingUser.password) {
                existingUser.password = '';
                synced = true;
              }
            }
            parsed.adminPasswordHash = undefined;
            parsed.schemaVersion = 2;
            synced = true;
          }
          const adminUsr = (parsed.users as StoredUser[]).find((u) => u.role === 'admin');
          if (!parsed.adminPasswordHash && adminUsr?.password) {
            parsed.adminPasswordHash = adminUsr.password;
            synced = true;
          }
          this.data = parsed;
          if (synced) this.save();
          return;
        }
      }
      this.seed();
    } catch {
      this.seed();
    }
  }

  public seed() {
    const now = new Date().toISOString();
    const yesterday = new Date(Date.now() - 86400000).toISOString();

    const users: StoredUser[] = [
      {
        _id: 'usr-customer-1',
        name: 'Aarav Sharma',
        email: 'customer@bazaarkart.in',
        password: '',
        role: 'customer',
        phone: '+91 98765 43210',
        isActive: true,
        createdAt: yesterday
      },
      {
        _id: 'usr-seller-1',
        name: 'Vikram Mehta',
        email: 'seller@bazaarkart.in',
        password: '',
        role: 'seller',
        phone: '+91 98201 11223',
        isActive: true,
        createdAt: yesterday
      },
      {
        _id: 'usr-seller-2',
        name: 'Priya Nair',
        email: 'urban@bazaarkart.in',
        password: '',
        role: 'seller',
        phone: '+91 98450 55667',
        isActive: true,
        createdAt: yesterday
      },
      {
        _id: 'usr-admin-1',
        name: 'Ananya Iyer',
        email: 'admin@bazaarkart.in',
        password: '',
        role: 'admin',
        phone: '+91 98111 99000',
        isActive: true,
        createdAt: yesterday
      },
      {
        _id: 'usr-delivery-1',
        name: 'Rohan Verma',
        email: 'delivery@bazaarkart.in',
        password: '',
        role: 'delivery',
        phone: '+91 99001 44556',
        isActive: true,
        createdAt: yesterday
      }
    ];

    const sellers: StoredSeller[] = [
      {
        _id: 'seller-1',
        user: 'usr-seller-1',
        storeName: 'RetailNet India Pvt Ltd',
        gstin: '27AAACR5055K1Z5',
        businessEmail: 'seller@bazaarkart.in',
        phone: '+91 98201 11223',
        address: 'Plot 14, Electronic City Phase 1, Bengaluru, Karnataka 560100',
        approvalStatus: 'approved',
        commissionRate: 8,
        createdAt: yesterday
      },
      {
        _id: 'seller-2',
        user: 'usr-seller-2',
        storeName: 'UrbanThreads Official',
        gstin: '29AABCU9603R1ZM',
        businessEmail: 'urban@bazaarkart.in',
        phone: '+91 98450 55667',
        address: '42 Linking Road, Bandra West, Mumbai, Maharashtra 400050',
        approvalStatus: 'approved',
        commissionRate: 10,
        createdAt: yesterday
      }
    ];

    const deliveryPartners: StoredDeliveryPartner[] = [
      {
        _id: 'dp-1',
        user: 'usr-delivery-1',
        name: 'Rohan Verma',
        phone: '+91 99001 44556',
        vehicleType: 'Electric Two-Wheeler',
        vehicleNumber: 'KA-01-EV-4821',
        zone: 'Bengaluru South & Central',
        isAvailable: true,
        completedDeliveries: 148
      }
    ];

    const products: StoredProduct[] = seedProducts.map((p) => ({
      ...p,
      lastActivityAt: now,
      createdAt: yesterday
    }));

    const addresses: StoredAddress[] = [
      {
        _id: 'addr-1',
        user: 'usr-customer-1',
        fullName: 'Aarav Sharma',
        phone: '+91 98765 43210',
        addressLine1: 'Flat 402, Emerald Heights, 12th Main Road',
        addressLine2: 'Indiranagar, Near Metro Station',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
        label: 'Home',
        isDefault: true
      },
      {
        _id: 'addr-2',
        user: 'usr-customer-1',
        fullName: 'Aarav Sharma',
        phone: '+91 98765 43210',
        addressLine1: 'Tower B, 7th Floor, Prestige Tech Park',
        addressLine2: 'Outer Ring Road, Marathahalli',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560103',
        label: 'Work',
        isDefault: false
      }
    ];

    const coupons: StoredCoupon[] = [
      {
        _id: 'cpn-1',
        code: 'SAVE10',
        discountType: 'percent',
        discountValue: 10,
        minOrderAmount: 999,
        maxDiscount: 2000,
        isActive: true,
        expiresAt: new Date(Date.now() + 86400000 * 90).toISOString()
      },
      {
        _id: 'cpn-2',
        code: 'WELCOME250',
        discountType: 'flat',
        discountValue: 250,
        minOrderAmount: 1499,
        maxDiscount: 250,
        isActive: true,
        expiresAt: new Date(Date.now() + 86400000 * 90).toISOString()
      }
    ];

    const orders: StoredOrder[] = [
      {
        _id: 'ORD-100241',
        user: 'usr-customer-1',
        orderItems: [
          {
            product: 'prod-2',
            seller: 'seller-1',
            name: 'SoundCraft Studio ANC Wireless Headphones (Matte Black)',
            image: '/src/assets/images/product_anc_headphones_1795055126699.jpg',
            mrp: 14999,
            price: 8999,
            quantity: 1
          }
        ],
        shippingAddress: {
          fullName: 'Aarav Sharma',
          phone: '+91 98765 43210',
          addressLine1: 'Flat 402, Emerald Heights, 12th Main Road',
          addressLine2: 'Indiranagar, Near Metro Station',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560038',
          label: 'Home'
        },
        subtotal: 8999,
        discount: 0,
        shippingCharge: 0,
        totalAmount: 8999,
        paymentMethod: 'Razorpay',
        paymentStatus: 'Paid',
        orderStatus: 'Out for Delivery',
        trackingHistory: [
          { status: 'Order Placed', note: 'Order received by BazaarKart', timestamp: yesterday },
          { status: 'Confirmed', note: 'Payment verified via Razorpay', timestamp: yesterday },
          { status: 'Packed', note: 'Packed by RetailNet India Pvt Ltd', timestamp: yesterday },
          { status: 'Shipped', note: 'Dispatched to Bengaluru South Hub', timestamp: now },
          { status: 'Out for Delivery', note: 'Assigned to delivery partner Rohan Verma', timestamp: now }
        ],
        deliveryPartner: 'dp-1',
        deliveryPartnerName: 'Rohan Verma',
        pickupStatus: 'In Transit',
        refundStatus: 'None',
        createdAt: yesterday
      }
    ];

    const payments: StoredPayment[] = [
      {
        _id: 'pay-100241',
        order: 'ORD-100241',
        user: 'usr-customer-1',
        gateway: 'Razorpay',
        razorpayOrderId: 'order_rzp_100241',
        razorpayPaymentId: 'pay_rzp_100241',
        amount: 8999,
        currency: 'INR',
        status: 'Paid',
        verified: true,
        createdAt: yesterday
      }
    ];

    const reviews: StoredReview[] = [
      {
        _id: 'rev-1',
        product: 'prod-1',
        user: 'usr-customer-1',
        userName: 'Aarav Sharma',
        rating: 5,
        comment: 'Outstanding AMOLED display and camera clarity even in low light. Worth every rupee!',
        verifiedPurchase: true,
        createdAt: yesterday
      },
      {
        _id: 'rev-2',
        product: 'prod-2',
        user: 'usr-customer-1',
        userName: 'Aarav Sharma',
        rating: 5,
        comment: 'Noise cancellation blocks out metro noise completely. Battery easily lasts a full work week.',
        verifiedPurchase: true,
        createdAt: yesterday
      }
    ];

    const notifications: StoredNotification[] = [
      {
        _id: 'notif-1',
        user: 'usr-customer-1',
        title: 'Order Out for Delivery',
        message: 'Order ORD-100241 is out for delivery with Rohan Verma (+91 99001 44556).',
        type: 'order',
        isRead: false,
        createdAt: now
      }
    ];

    this.data = {
      users,
      sellers,
      deliveryPartners,
      categories: seedCategories,
      products,
      carts: [],
      wishlists: [{ _id: 'wl-1', user: 'usr-customer-1', products: ['prod-1', 'prod-5'], updatedAt: now }],
      addresses,
      orders,
      payments,
      reviews,
      coupons,
      notifications,
      complaints: [],
      platformCommissionRate: 8,
      schemaVersion: 2
    };

    this.save();
  }

  public save() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch {
      // Ignore write failures in read-only environments
    }
  }

  public get db() { return this.data; }
  public setMongoConnected(val: boolean) { this.isMongoAtlasConnected = val; }
  public isAtlasConnected() { return this.isMongoAtlasConnected; }
}

export const store = new MarketplaceStore();

export const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri || mongoUri.includes('localhost') || mongoUri.includes('127.0.0.1')) {
    try {
      if (mongoUri) {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 1500 });
        store.setMongoConnected(true);
        console.log('[MongoDB] Connected to local MongoDB');
        return;
      }
    } catch {
      // Fallback to persistent JSON store
    }
    store.setMongoConnected(false);
    console.log('[Database] Running persistent Mongoose-compatible store (.data/marketplace_db.json)');
    return;
  }

  try {
    const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
    store.setMongoConnected(true);
    console.log(`[MongoDB Atlas] Connected: ${conn.connection.host}`);
  } catch (err) {
    store.setMongoConnected(false);
    console.warn('[MongoDB Atlas] Connection unavailable; using persistent local store:', (err as Error).message);
  }
};
