import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { store, OrderLifecycleStatus, StoredCategory, StoredCoupon } from '../config/db.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { pushNotification } from '../services/notificationService.ts';

// ==================== SELLER CONTROLLERS ====================
export const getSellerDashboard = (req: AuthRequest, res: Response): void => {
  const seller = store.db.sellers.find((s) => s.user === req.user?._id);
  if (!seller) {
    res.status(404).json({ success: false, message: 'Seller profile not found.' });
    return;
  }

  const myProducts = store.db.products.filter((p) => p.seller === seller._id);
  const myOrders = store.db.orders.filter((o) =>
    o.orderItems.some((item) => item.seller === seller._id)
  );

  let grossRevenue = 0;
  let unitsSold = 0;
  for (const ord of myOrders) {
    if (ord.orderStatus === 'Cancelled' || ord.orderStatus === 'Returned') continue;
    for (const item of ord.orderItems) {
      if (item.seller === seller._id) {
        grossRevenue += item.price * item.quantity;
        unitsSold += item.quantity;
      }
    }
  }

  const commissionDeducted = Math.round((grossRevenue * seller.commissionRate) / 100);
  const netEarnings = Math.max(0, grossRevenue - commissionDeducted);

  res.status(200).json({
    success: true,
    seller,
    analytics: {
      totalProducts: myProducts.length,
      lowStockCount: myProducts.filter((p) => p.stock <= 10).length,
      totalOrders: myOrders.length,
      unitsSold,
      grossRevenue,
      commissionDeducted,
      netEarnings
    },
    products: myProducts,
    orders: myOrders
  });
};

export const updateSellerOrderStatus = (req: AuthRequest, res: Response): void => {
  const seller = store.db.sellers.find((s) => s.user === req.user?._id);
  if (!seller) {
    res.status(403).json({ success: false, message: 'Seller profile required.' });
    return;
  }

  const order = store.db.orders.find((o) => o._id === req.params.id);
  if (!order || !order.orderItems.some((i) => i.seller === seller._id)) {
    res.status(404).json({ success: false, message: 'Order not found for this seller.' });
    return;
  }

  const allowedSellerStatuses: OrderLifecycleStatus[] = ['Confirmed', 'Processing', 'Packed', 'Shipped'];
  const nextStatus = req.body.status as OrderLifecycleStatus;
  if (!allowedSellerStatuses.includes(nextStatus)) {
    res.status(400).json({ success: false, message: `Sellers can set status to: ${allowedSellerStatuses.join(', ')}` });
    return;
  }

  order.orderStatus = nextStatus;
  order.trackingHistory.push({
    status: nextStatus,
    note: `Updated by seller (${seller.storeName})`,
    timestamp: new Date().toISOString()
  });
  store.save();

  pushNotification(order.user, `Order ${order._id}: ${nextStatus}`, `Seller updated your order status to ${nextStatus}.`, 'order');
  res.status(200).json({ success: true, message: `Order updated to ${nextStatus}.`, order });
};

function hasValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export const uploadProductImage = (req: AuthRequest, res: Response): void => {
  const { imageData, fileName } = req.body;
  if (!imageData || typeof imageData !== 'string') {
    res.status(400).json({ success: false, message: 'Image data is required.' });
    return;
  }

  const match = imageData.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    res.status(400).json({ success: false, message: 'Unsupported image format. Upload PNG, JPG, or WEBP only.' });
    return;
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const base64Clean = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Clean, 'base64');

  if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
    res.status(400).json({ success: false, message: 'Image size must be between 1 byte and 3 MB.' });
    return;
  }

  if (!hasValidImageMagicBytes(buffer, ext)) {
    res.status(400).json({ success: false, message: 'Invalid image file signature.' });
    return;
  }

  const uploadDir = path.resolve(process.cwd(), 'backend', 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const safeBase = (typeof fileName === 'string' ? fileName : 'product').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'product';
  const finalName = `${safeBase}-${Date.now()}.${ext}`;
  const targetPath = path.resolve(uploadDir, finalName);
  if (!targetPath.startsWith(uploadDir + path.sep)) {
    res.status(400).json({ success: false, message: 'Invalid file destination.' });
    return;
  }

  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({ success: true, url: `/uploads/${finalName}` });
};

// ==================== ADMIN CONTROLLERS ====================
export const getAdminDashboard = (_req: AuthRequest, res: Response): void => {
  const customers = store.db.users.filter((u) => u.role === 'customer').map(({ password: _, ...u }) => u);
  const sellers = store.db.sellers;
  const products = store.db.products;
  const orders = store.db.orders;

  const validOrders = orders.filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned');
  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const platformCommissionEarned = Math.round((totalRevenue * store.db.platformCommissionRate) / 100);

  res.status(200).json({
    success: true,
    analytics: {
      totalCustomers: customers.length,
      totalSellers: sellers.length,
      pendingSellers: sellers.filter((s) => s.approvalStatus === 'pending').length,
      totalProducts: products.length,
      totalOrders: orders.length,
      totalRevenue,
      platformCommissionRate: store.db.platformCommissionRate,
      platformCommissionEarned
    },
    customers,
    sellers,
    deliveryPartners: store.db.deliveryPartners,
    orders,
    categories: store.db.categories,
    coupons: store.db.coupons,
    complaints: store.db.complaints
  });
};

export const toggleUserActive = (req: AuthRequest, res: Response): void => {
  const user = store.db.users.find((u) => u._id === req.params.id);
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }
  if (user.role === 'admin') {
    res.status(400).json({ success: false, message: 'Cannot deactivate admin account.' });
    return;
  }
  user.isActive = !user.isActive;
  store.save();
  res.status(200).json({ success: true, isActive: user.isActive });
};

export const updateSellerApproval = (req: AuthRequest, res: Response): void => {
  const seller = store.db.sellers.find((s) => s._id === req.params.id);
  if (!seller) {
    res.status(404).json({ success: false, message: 'Seller not found.' });
    return;
  }
  const { status } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    res.status(400).json({ success: false, message: 'Invalid approval status.' });
    return;
  }
  seller.approvalStatus = status;
  store.save();
  pushNotification(seller.user, `Seller Account ${status.toUpperCase()}`, `Your store "${seller.storeName}" status is now ${status}.`, 'seller');
  res.status(200).json({ success: true, seller });
};

export const adminUpdateOrder = (req: AuthRequest, res: Response): void => {
  const order = store.db.orders.find((o) => o._id === req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }

  const allowedStatuses: OrderLifecycleStatus[] = [
    'Order Placed',
    'Confirmed',
    'Processing',
    'Packed',
    'Shipped',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
    'Return Requested',
    'Returned'
  ];
  const { orderStatus, deliveryPartnerId, refundStatus } = req.body;
  if (orderStatus !== undefined) {
    if (!allowedStatuses.includes(orderStatus as OrderLifecycleStatus)) {
      res.status(400).json({ success: false, message: 'Invalid order status.' });
      return;
    }
    order.orderStatus = orderStatus as OrderLifecycleStatus;
    order.trackingHistory.push({
      status: orderStatus,
      note: 'Updated by marketplace admin',
      timestamp: new Date().toISOString()
    });
    if (orderStatus === 'Returned') {
      order.refundStatus = 'Completed';
      order.paymentStatus = 'Refunded';
    }
  }

  if (deliveryPartnerId) {
    const dp = store.db.deliveryPartners.find((d) => d._id === deliveryPartnerId);
    if (dp) {
      order.deliveryPartner = dp._id;
      order.deliveryPartnerName = dp.name;
    }
  }

  if (refundStatus && ['None', 'Initiated', 'Completed'].includes(refundStatus)) {
    order.refundStatus = refundStatus;
    if (refundStatus === 'Completed') {
      order.paymentStatus = 'Refunded';
    }
  }

  store.save();
  pushNotification(order.user, `Order ${order._id} Updated`, `Status: ${order.orderStatus}${order.refundStatus !== 'None' ? ` · Refund: ${order.refundStatus}` : ''}.`, 'order');
  res.status(200).json({ success: true, order });
};

export const manageCategory = (req: AuthRequest, res: Response): void => {
  const { name, description } = req.body;
  if (!name || !String(name).trim()) {
    res.status(400).json({ success: false, message: 'Category name is required.' });
    return;
  }
  const cleanName = String(name).trim();
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  if (store.db.categories.some((c) => c.slug === slug)) {
    res.status(409).json({ success: false, message: 'Category already exists.' });
    return;
  }
  const cat: StoredCategory = {
    _id: `cat-${Date.now()}`,
    name: cleanName,
    slug,
    description: description ? String(description).trim() : '',
    isActive: true
  };
  store.db.categories.push(cat);
  store.save();
  res.status(201).json({ success: true, category: cat });
};

export const deleteCategory = (req: AuthRequest, res: Response): void => {
  const idx = store.db.categories.findIndex((c) => c._id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Category not found.' });
    return;
  }
  store.db.categories.splice(idx, 1);
  store.save();
  res.status(200).json({ success: true });
};

export const createCoupon = (req: AuthRequest, res: Response): void => {
  const { code, discountType, discountValue, minOrderAmount = 0, maxDiscount = 1000, daysValid = 30 } = req.body;
  if (typeof code !== 'string' || !code.trim() || !['percent', 'flat'].includes(String(discountType))) {
    res.status(400).json({ success: false, message: 'Valid coupon code and discount type are required.' });
    return;
  }
  const val = Number(discountValue);
  const minAmt = Number(minOrderAmount);
  const maxDisc = Number(maxDiscount);
  const days = Number(daysValid);
  if (
    !Number.isFinite(val) ||
    val <= 0 ||
    (discountType === 'percent' && val > 90) ||
    !Number.isFinite(minAmt) ||
    minAmt < 0 ||
    !Number.isFinite(maxDisc) ||
    maxDisc <= 0 ||
    !Number.isFinite(days) ||
    days < 1 ||
    days > 365
  ) {
    res.status(400).json({ success: false, message: 'Invalid coupon numeric values.' });
    return;
  }
  const upperCode = code.trim().toUpperCase().slice(0, 24);
  if (store.db.coupons.some((c) => c.code === upperCode)) {
    res.status(409).json({ success: false, message: 'Coupon code already exists.' });
    return;
  }
  const coupon: StoredCoupon = {
    _id: `cpn-${Date.now()}`,
    code: upperCode,
    discountType: discountType === 'flat' ? 'flat' : 'percent',
    discountValue: val,
    minOrderAmount: minAmt,
    maxDiscount: maxDisc,
    isActive: true,
    expiresAt: new Date(Date.now() + 86400000 * days).toISOString()
  };
  store.db.coupons.push(coupon);
  store.save();
  res.status(201).json({ success: true, coupon });
};

export const deleteCoupon = (req: AuthRequest, res: Response): void => {
  const idx = store.db.coupons.findIndex((c) => c._id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Coupon not found.' });
    return;
  }
  store.db.coupons.splice(idx, 1);
  store.save();
  res.status(200).json({ success: true });
};

export const updateComplaintStatus = (req: AuthRequest, res: Response): void => {
  const complaint = store.db.complaints.find((c) => c._id === req.params.id);
  if (!complaint) {
    res.status(404).json({ success: false, message: 'Complaint not found.' });
    return;
  }
  if (req.body.status !== undefined) {
    if (!['Open', 'In Progress', 'Resolved'].includes(req.body.status)) {
      res.status(400).json({ success: false, message: 'Invalid complaint status.' });
      return;
    }
    complaint.status = req.body.status;
  }
  if (req.body.adminNote !== undefined) complaint.adminNote = String(req.body.adminNote).trim().slice(0, 500);
  store.save();
  pushNotification(complaint.user, `Support Ticket ${complaint.status}`, complaint.adminNote || `Your ticket "${complaint.subject}" is now ${complaint.status}.`, 'system');
  res.status(200).json({ success: true, complaint });
};

export const updateCommissionRate = (req: AuthRequest, res: Response): void => {
  const rate = Number(req.body.rate);
  if (isNaN(rate) || rate < 0 || rate > 50) {
    res.status(400).json({ success: false, message: 'Commission rate must be between 0% and 50%.' });
    return;
  }
  store.db.platformCommissionRate = rate;
  for (const s of store.db.sellers) {
    s.commissionRate = rate;
  }
  store.save();
  res.status(200).json({ success: true, rate });
};

// ==================== DELIVERY PARTNER CONTROLLERS ====================
export const getDeliveryDashboard = (req: AuthRequest, res: Response): void => {
  const partner = store.db.deliveryPartners.find((d) => d.user === req.user?._id);
  if (!partner) {
    res.status(404).json({ success: false, message: 'Delivery partner profile not found.' });
    return;
  }
  const assignedOrders = store.db.orders.filter(
    (o) => o.deliveryPartner === partner._id && o.orderStatus !== 'Cancelled'
  );
  res.status(200).json({ success: true, partner, orders: assignedOrders });
};

export const updateDeliveryStatus = (req: AuthRequest, res: Response): void => {
  const partner = store.db.deliveryPartners.find((d) => d.user === req.user?._id);
  if (!partner) {
    res.status(403).json({ success: false, message: 'Delivery partner access required.' });
    return;
  }
  const order = store.db.orders.find((o) => o._id === req.params.id && o.deliveryPartner === partner._id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Assigned order not found.' });
    return;
  }

  const { action } = req.body; // 'pickup' | 'out_for_delivery' | 'delivered'
  const now = new Date().toISOString();

  if (action === 'pickup') {
    order.pickupStatus = 'Picked Up';
    if (['Order Placed', 'Confirmed', 'Processing', 'Packed'].includes(order.orderStatus)) {
      order.orderStatus = 'Shipped';
    }
    order.trackingHistory.push({ status: 'Picked Up', note: `Picked up by ${partner.name}`, timestamp: now });
  } else if (action === 'out_for_delivery') {
    order.pickupStatus = 'In Transit';
    order.orderStatus = 'Out for Delivery';
    order.trackingHistory.push({ status: 'Out for Delivery', note: `${partner.name} is on the way`, timestamp: now });
  } else if (action === 'delivered') {
    order.pickupStatus = 'Delivered';
    order.orderStatus = 'Delivered';
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
    }
    partner.completedDeliveries += 1;
    order.trackingHistory.push({
      status: 'Delivered',
      note: `Delivered safely by ${partner.name}${order.paymentMethod === 'COD' ? ' · COD Cash Collected' : ''}`,
      timestamp: now
    });
  } else {
    res.status(400).json({ success: false, message: 'Invalid delivery action.' });
    return;
  }

  store.save();
  pushNotification(order.user, `Delivery Update: ${order.orderStatus}`, `Order ${order._id} is now ${order.orderStatus}.`, 'order');
  res.status(200).json({ success: true, order, partner });
};
