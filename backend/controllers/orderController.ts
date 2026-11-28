import { Response } from 'express';
import crypto from 'crypto';
import { store, StoredOrder, StoredOrderItem, StoredPayment, StoredComplaint, computeTrendScore } from '../config/db.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { FREE_DELIVERY_THRESHOLD_INR, STANDARD_DELIVERY_FEE_INR } from './cartController.ts';
import { pushNotification } from '../services/notificationService.ts';
import { realtimeHub } from '../services/realtimeService.ts';

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || '';

const pendingRazorpayOrders = new Map<string, { userId: string; amountPaise: number; expiresAt: number }>();

function pruneExpiredPendingOrders() {
  const now = Date.now();
  for (const [id, entry] of pendingRazorpayOrders.entries()) {
    if (entry.expiresAt < now) {
      pendingRazorpayOrders.delete(id);
    }
  }
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function computeVerifiedTotals(itemsInput: { product: string; quantity: number }[], couponCode?: string) {
  let subtotal = 0;
  const orderItems: StoredOrderItem[] = [];

  for (const raw of itemsInput) {
    if (!raw || typeof raw.product !== 'string') {
      throw new Error('Invalid order item.');
    }
    const qty = Number(raw.quantity);
    if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new Error('Item quantity must be a whole number between 1 and 50.');
    }
    const product = store.db.products.find((p) => p._id === raw.product);
    if (!product || !product.isAvailable) {
      throw new Error('Product not found or unavailable.');
    }
    if (product.stock < qty) {
      throw new Error(`Insufficient stock for "${product.name}". Available: ${product.stock}.`);
    }
    subtotal += product.price * qty;
    orderItems.push({
      product: product._id,
      seller: product.seller,
      name: product.name,
      image: product.images[0] || '/src/assets/images/product_smartphone_pro_1795055126893.jpg',
      mrp: product.mrp,
      price: product.price,
      quantity: qty
    });
  }

  let discount = 0;
  let validCouponCode: string | undefined;
  if (couponCode && typeof couponCode === 'string') {
    const coupon = store.db.coupons.find(
      (c) => c.code.toUpperCase() === couponCode.trim().toUpperCase() && c.isActive
    );
    if (coupon && new Date(coupon.expiresAt).getTime() > Date.now() && subtotal >= coupon.minOrderAmount) {
      validCouponCode = coupon.code;
      discount =
        coupon.discountType === 'percent'
          ? Math.min(Math.round((subtotal * coupon.discountValue) / 100), coupon.maxDiscount)
          : Math.min(coupon.discountValue, subtotal);
    }
  }

  const afterDiscount = Math.max(0, subtotal - discount);
  const shippingCharge = afterDiscount >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const totalAmount = afterDiscount + shippingCharge;

  return { orderItems, subtotal, discount, validCouponCode, shippingCharge, totalAmount };
}

export const createRazorpayOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }

  try {
    pruneExpiredPendingOrders();
    const { items, couponCode } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'Cart is empty.' });
      return;
    }

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      res.status(503).json({
        success: false,
        message: 'Razorpay credentials are not configured on the server. Please use Cash on Delivery or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      });
      return;
    }

    const totals = computeVerifiedTotals(items, couponCode);
    const amountPaise = Math.round(totals.totalAmount * 100);

    const basicAuth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`
      })
    });
    const rzpOrder = (await rzpRes.json()) as { id?: string; amount?: number; error?: { description?: string } };
    if (!rzpRes.ok || !rzpOrder.id) {
      res.status(502).json({ success: false, message: rzpOrder.error?.description || 'Razorpay order creation failed.' });
      return;
    }
    pendingRazorpayOrders.set(rzpOrder.id, {
      userId: req.user._id,
      amountPaise,
      expiresAt: Date.now() + 30 * 60 * 1000
    });
    res.status(200).json({
      success: true,
      keyId: RAZORPAY_KEY_ID,
      razorpayOrderId: rzpOrder.id,
      amountPaise,
      amountInr: totals.totalAmount
    });
  } catch (err) {
    res.status(400).json({ success: false, message: (err as Error).message });
  }
};

export const placeOrder = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }

  try {
    pruneExpiredPendingOrders();
    const {
      items,
      shippingAddress,
      paymentMethod = 'COD',
      couponCode,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'No items in order.' });
      return;
    }

    if (
      !shippingAddress ||
      typeof shippingAddress.fullName !== 'string' ||
      typeof shippingAddress.phone !== 'string' ||
      typeof shippingAddress.addressLine1 !== 'string' ||
      typeof shippingAddress.city !== 'string' ||
      typeof shippingAddress.state !== 'string' ||
      typeof shippingAddress.pincode !== 'string' ||
      !shippingAddress.fullName.trim() ||
      !shippingAddress.phone.trim() ||
      !shippingAddress.addressLine1.trim() ||
      !shippingAddress.city.trim() ||
      !shippingAddress.state.trim() ||
      !/^\d{6}$/.test(shippingAddress.pincode.trim())
    ) {
      res.status(400).json({ success: false, message: 'Complete Indian delivery address with valid 6-digit PIN code is required.' });
      return;
    }

    // Server-side price, coupon, shipping, and stock verification
    const { orderItems, subtotal, discount, validCouponCode, shippingCharge, totalAmount } = computeVerifiedTotals(
      items,
      couponCode
    );

    let paymentStatus: StoredOrder['paymentStatus'] = 'Pending';
    let verified = false;

    if (paymentMethod === 'Razorpay') {
      if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
        res.status(503).json({ success: false, message: 'Razorpay credentials are not configured on the server.' });
        return;
      }
      if (
        typeof razorpayOrderId !== 'string' ||
        typeof razorpayPaymentId !== 'string' ||
        typeof razorpaySignature !== 'string' ||
        !razorpayOrderId ||
        !razorpayPaymentId ||
        !razorpaySignature
      ) {
        res.status(400).json({ success: false, message: 'Razorpay payment verification payload is incomplete.' });
        return;
      }

      const alreadyUsed = store.db.payments.some(
        (p) => p.razorpayOrderId === razorpayOrderId || p.razorpayPaymentId === razorpayPaymentId
      );
      if (alreadyUsed) {
        res.status(409).json({ success: false, message: 'Payment reference has already been used.' });
        return;
      }

      const pendingOrder = pendingRazorpayOrders.get(razorpayOrderId);
      if (!pendingOrder || pendingOrder.userId !== req.user._id) {
        res.status(400).json({ success: false, message: 'Payment session is invalid or expired. Please retry checkout.' });
        return;
      }

      const expectedPaise = Math.round(totalAmount * 100);
      if (pendingOrder.amountPaise !== expectedPaise) {
        res.status(400).json({ success: false, message: 'Order total changed after payment creation. Please retry payment.' });
        return;
      }

      const expectedSignature = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      if (!timingSafeHexEqual(expectedSignature, razorpaySignature)) {
        res.status(400).json({ success: false, message: 'Razorpay signature verification failed. Payment rejected.' });
        return;
      }

      pendingRazorpayOrders.delete(razorpayOrderId);
      paymentStatus = 'Paid';
      verified = true;
    }

    // Decrement stock & update real-time trend metrics
    const nowIso = new Date().toISOString();
    for (const item of orderItems) {
      const product = store.db.products.find((p) => p._id === item.product);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        product.unitsSoldToday = (product.unitsSoldToday || 0) + item.quantity;
        product.lastActivityAt = nowIso;
        product.lastEventLabel = `Ordered from ${String(shippingAddress.city).trim()}`;
        product.trendScore = computeTrendScore(product);
        if (product.trendScore >= 86) {
          product.isTrending = true;
        }
      }
    }

    const now = new Date().toISOString();
    const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const defaultDp = store.db.deliveryPartners.find((d) => d.isAvailable);

    const initialStatus = paymentMethod === 'Razorpay' ? 'Confirmed' : 'Order Placed';
    const trackingHistory = [
      { status: 'Order Placed', note: 'Order placed by customer on BazaarKart', timestamp: now }
    ];
    if (paymentMethod === 'Razorpay') {
      trackingHistory.push({
        status: 'Confirmed',
        note: `Payment verified via Razorpay (${razorpayPaymentId})`,
        timestamp: now
      });
    }

    const newOrder: StoredOrder = {
      _id: orderId,
      user: req.user._id,
      orderItems,
      shippingAddress: {
        fullName: String(shippingAddress.fullName).trim(),
        phone: String(shippingAddress.phone).trim(),
        addressLine1: String(shippingAddress.addressLine1).trim(),
        addressLine2: shippingAddress.addressLine2 ? String(shippingAddress.addressLine2).trim() : '',
        city: String(shippingAddress.city).trim(),
        state: String(shippingAddress.state).trim(),
        pincode: String(shippingAddress.pincode).trim(),
        label: shippingAddress.label || 'Home'
      },
      subtotal,
      discount,
      shippingCharge,
      couponCode: validCouponCode,
      totalAmount,
      paymentMethod: paymentMethod === 'Razorpay' ? 'Razorpay' : 'COD',
      paymentStatus,
      orderStatus: initialStatus,
      trackingHistory,
      deliveryPartner: defaultDp?._id,
      deliveryPartnerName: defaultDp?.name,
      pickupStatus: 'Pending',
      refundStatus: 'None',
      createdAt: now
    };

    store.db.orders.unshift(newOrder);

    const paymentRecord: StoredPayment = {
      _id: `pay-${Date.now()}`,
      order: orderId,
      user: req.user._id,
      gateway: newOrder.paymentMethod,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      amount: totalAmount,
      currency: 'INR',
      status: paymentStatus,
      verified,
      createdAt: now
    };
    store.db.payments.unshift(paymentRecord);

    // Clear user's backend cart
    const cart = store.db.carts.find((c) => c.user === req.user?._id);
    if (cart) {
      cart.items = [];
      cart.couponCode = undefined;
      cart.updatedAt = now;
    }

    store.save();

    for (const item of orderItems) {
      const product = store.db.products.find((p) => p._id === item.product);
      if (product) {
        realtimeHub.recordEvent({
          type: 'order:placed',
          product,
          message: `${item.quantity}× ordered in ${newOrder.shippingAddress.city}`
        });
        realtimeHub.broadcastProductUpdate(product._id);
      }
    }

    pushNotification(
      req.user._id,
      `Order ${orderId} Placed`,
      `Your order worth ₹${totalAmount.toLocaleString('en-IN')} (${newOrder.paymentMethod}) has been placed.`,
      'order'
    );

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      order: newOrder
    });
  } catch (err) {
    res.status(400).json({ success: false, message: (err as Error).message });
  }
};

export const getMyOrders = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const orders = store.db.orders.filter((o) => o.user === req.user?._id);
  res.status(200).json({ success: true, orders });
};

export const cancelOrder = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const order = store.db.orders.find((o) => o._id === req.params.id && o.user === req.user?._id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }

  if (['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned'].includes(order.orderStatus)) {
    res.status(400).json({ success: false, message: `Order cannot be cancelled while status is ${order.orderStatus}.` });
    return;
  }

  order.orderStatus = 'Cancelled';
  order.trackingHistory.push({
    status: 'Cancelled',
    note: 'Cancelled by customer',
    timestamp: new Date().toISOString()
  });

  // Restore stock
  for (const item of order.orderItems) {
    const product = store.db.products.find((p) => p._id === item.product);
    if (product) {
      product.stock += item.quantity;
      product.lastActivityAt = new Date().toISOString();
      product.lastEventLabel = 'Stock released from cancellation';
    }
  }

  if (order.paymentStatus === 'Paid') {
    order.refundStatus = 'Initiated';
  }

  store.save();
  for (const item of order.orderItems) {
    realtimeHub.broadcastProductUpdate(item.product);
  }
  pushNotification(req.user._id, `Order ${order._id} Cancelled`, 'Your order was cancelled and stock has been released.', 'order');
  res.status(200).json({ success: true, message: 'Order cancelled.', order });
};

export const requestOrderReturn = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const order = store.db.orders.find((o) => o._id === req.params.id && o.user === req.user?._id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }
  if (order.orderStatus !== 'Delivered') {
    res.status(400).json({ success: false, message: 'Returns can only be requested after delivery.' });
    return;
  }

  const reason = req.body.reason ? String(req.body.reason).trim() : 'Customer requested return';
  order.orderStatus = 'Return Requested';
  order.returnReason = reason;
  order.refundStatus = 'Initiated';
  order.trackingHistory.push({
    status: 'Return Requested',
    note: `Reason: ${reason}`,
    timestamp: new Date().toISOString()
  });

  store.save();
  pushNotification(req.user._id, `Return Requested (${order._id})`, 'Your return & refund request is under admin review.', 'order');
  res.status(200).json({ success: true, message: 'Return request submitted.', order });
};

export const getMyComplaints = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const complaints = store.db.complaints.filter((c) => c.user === req.user?._id);
  res.status(200).json({ success: true, complaints });
};

export const createComplaint = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { orderId, subject, description } = req.body;
  if (!subject || !description) {
    res.status(400).json({ success: false, message: 'Subject and description are required.' });
    return;
  }

  const complaint: StoredComplaint = {
    _id: `cmp-${Date.now()}`,
    user: req.user._id,
    userName: req.user.name,
    orderId: orderId ? String(orderId).trim() : undefined,
    subject: String(subject).trim(),
    description: String(description).trim(),
    status: 'Open',
    createdAt: new Date().toISOString()
  };

  store.db.complaints.unshift(complaint);
  store.save();
  res.status(201).json({ success: true, message: 'Support ticket submitted.', complaint });
};
