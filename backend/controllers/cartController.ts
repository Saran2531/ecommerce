import { Response } from 'express';
import { store, StoredCart, StoredAddress, computeTrendScore } from '../config/db.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { realtimeHub } from '../services/realtimeService.ts';

export const FREE_DELIVERY_THRESHOLD_INR = 499;
export const STANDARD_DELIVERY_FEE_INR = 40;

export function calculateCartPricing(cart: StoredCart) {
  const populatedItems = cart.items
    .map((ci) => {
      const product = store.db.products.find((p) => p._id === ci.product);
      if (!product) return null;
      return {
        product: {
          _id: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          image: product.images[0] || '/assets/products/smartphone.svg',
          mrp: product.mrp,
          price: product.price,
          stock: product.stock,
          isAvailable: product.isAvailable
        },
        quantity: ci.quantity
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const mrpTotal = populatedItems.reduce((sum, i) => sum + i.product.mrp * i.quantity, 0);
  const subtotal = populatedItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const productDiscount = Math.max(0, mrpTotal - subtotal);

  let couponDiscount = 0;
  let appliedCoupon: string | undefined;
  if (cart.couponCode) {
    const coupon = store.db.coupons.find(
      (c) => c.code.toUpperCase() === cart.couponCode?.toUpperCase() && c.isActive
    );
    if (coupon && new Date(coupon.expiresAt).getTime() > Date.now() && subtotal >= coupon.minOrderAmount) {
      appliedCoupon = coupon.code;
      if (coupon.discountType === 'percent') {
        couponDiscount = Math.min(Math.round((subtotal * coupon.discountValue) / 100), coupon.maxDiscount);
      } else {
        couponDiscount = Math.min(coupon.discountValue, subtotal);
      }
    }
  }

  const afterDiscount = Math.max(0, subtotal - couponDiscount);
  const shippingCharge = afterDiscount === 0 || afterDiscount >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const totalAmount = afterDiscount + shippingCharge;
  const totalItems = populatedItems.reduce((sum, i) => sum + i.quantity, 0);

  return {
    _id: cart._id,
    items: populatedItems,
    totalItems,
    mrpTotal,
    subtotal,
    productDiscount,
    couponCode: appliedCoupon,
    couponDiscount,
    shippingCharge,
    totalAmount,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR
  };
}

function getOrCreateCart(userId: string): StoredCart {
  let cart = store.db.carts.find((c) => c.user === userId);
  if (!cart) {
    cart = { _id: `cart-${userId}`, user: userId, items: [], updatedAt: new Date().toISOString() };
    store.db.carts.push(cart);
    store.save();
  }
  return cart;
}

export const getCart = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const cart = getOrCreateCart(req.user._id);
  res.status(200).json({ success: true, cart: calculateCartPricing(cart) });
};

export const addToCart = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { productId, quantity = 1 } = req.body;
  if (typeof productId !== 'string' || !productId) {
    res.status(400).json({ success: false, message: 'Valid productId is required.' });
    return;
  }
  const product = store.db.products.find((p) => p._id === productId);
  if (!product || !product.isAvailable) {
    res.status(404).json({ success: false, message: 'Product unavailable.' });
    return;
  }

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
    res.status(400).json({ success: false, message: 'Quantity must be a whole number between 1 and 50.' });
    return;
  }
  const cart = getOrCreateCart(req.user._id);
  const existing = cart.items.find((i) => i.product === productId);
  const targetQty = existing ? existing.quantity + qty : qty;

  if (targetQty > product.stock) {
    res.status(400).json({ success: false, message: `Only ${product.stock} unit(s) available in stock.` });
    return;
  }

  if (existing) {
    existing.quantity = targetQty;
  } else {
    cart.items.push({ product: productId, quantity: targetQty });
  }
  cart.updatedAt = new Date().toISOString();
  product.cartAddsToday = (product.cartAddsToday || 0) + qty;
  product.lastActivityAt = cart.updatedAt;
  product.lastEventLabel = `Added to bag ${product.cartAddsToday}× today`;
  product.trendScore = computeTrendScore(product);
  store.save();

  realtimeHub.recordEvent({
    type: 'cart:add',
    product,
    message: `${req.user.name.split(' ')[0]} added ${qty}× to cart`
  });
  realtimeHub.broadcastProductUpdate(product._id);

  res.status(200).json({ success: true, message: 'Added to cart.', cart: calculateCartPricing(cart) });
};

export const updateCartItem = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { productId } = req.params;
  const qty = Number(req.body.quantity);
  if (!Number.isFinite(qty) || !Number.isInteger(qty)) {
    res.status(400).json({ success: false, message: 'Quantity must be a valid whole number.' });
    return;
  }
  const cart = getOrCreateCart(req.user._id);
  const idx = cart.items.findIndex((i) => i.product === productId);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Item not found in cart.' });
    return;
  }

  if (qty <= 0) {
    cart.items.splice(idx, 1);
  } else {
    if (qty > 50) {
      res.status(400).json({ success: false, message: 'Maximum quantity per item is 50.' });
      return;
    }
    const product = store.db.products.find((p) => p._id === productId);
    if (product && qty > product.stock) {
      res.status(400).json({ success: false, message: `Maximum available stock is ${product.stock}.` });
      return;
    }
    cart.items[idx].quantity = qty;
  }
  cart.updatedAt = new Date().toISOString();
  store.save();

  res.status(200).json({ success: true, cart: calculateCartPricing(cart) });
};

export const removeFromCart = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const cart = getOrCreateCart(req.user._id);
  cart.items = cart.items.filter((i) => i.product !== req.params.productId);
  cart.updatedAt = new Date().toISOString();
  store.save();
  res.status(200).json({ success: true, cart: calculateCartPricing(cart) });
};

export const clearCart = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const cart = getOrCreateCart(req.user._id);
  cart.items = [];
  cart.couponCode = undefined;
  cart.updatedAt = new Date().toISOString();
  store.save();
  res.status(200).json({ success: true, cart: calculateCartPricing(cart) });
};

export const applyCoupon = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { code } = req.body;
  const cart = getOrCreateCart(req.user._id);

  if (!code || !String(code).trim()) {
    cart.couponCode = undefined;
    store.save();
    res.status(200).json({ success: true, message: 'Coupon removed.', cart: calculateCartPricing(cart) });
    return;
  }

  const coupon = store.db.coupons.find(
    (c) => c.code.toUpperCase() === String(code).trim().toUpperCase() && c.isActive
  );
  if (!coupon) {
    res.status(404).json({ success: false, message: 'Invalid or inactive coupon code.' });
    return;
  }

  if (new Date(coupon.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ success: false, message: 'This coupon has expired.' });
    return;
  }

  const currentPricing = calculateCartPricing({ ...cart, couponCode: undefined });
  if (currentPricing.subtotal < coupon.minOrderAmount) {
    res.status(400).json({
      success: false,
      message: `Minimum order value of ₹${coupon.minOrderAmount.toLocaleString('en-IN')} required for ${coupon.code}.`
    });
    return;
  }

  cart.couponCode = coupon.code;
  store.save();
  res.status(200).json({
    success: true,
    message: `Coupon ${coupon.code} applied!`,
    cart: calculateCartPricing(cart)
  });
};

// Wishlist
export const getWishlist = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  let wl = store.db.wishlists.find((w) => w.user === req.user?._id);
  if (!wl) {
    wl = { _id: `wl-${req.user._id}`, user: req.user._id, products: [], updatedAt: new Date().toISOString() };
    store.db.wishlists.push(wl);
    store.save();
  }
  const products = wl.products
    .map((id) => store.db.products.find((p) => p._id === id))
    .filter((p) => p !== undefined);

  res.status(200).json({ success: true, productIds: wl.products, products });
};

export const toggleWishlist = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { productId } = req.params;
  let wl = store.db.wishlists.find((w) => w.user === req.user?._id);
  if (!wl) {
    wl = { _id: `wl-${req.user._id}`, user: req.user._id, products: [], updatedAt: new Date().toISOString() };
    store.db.wishlists.push(wl);
  }

  const exists = wl.products.includes(productId);
  if (exists) {
    wl.products = wl.products.filter((id) => id !== productId);
  } else {
    wl.products.push(productId);
  }
  wl.updatedAt = new Date().toISOString();
  store.save();

  const products = wl.products
    .map((id) => store.db.products.find((p) => p._id === id))
    .filter((p) => p !== undefined);

  res.status(200).json({
    success: true,
    added: !exists,
    message: exists ? 'Removed from wishlist.' : 'Saved to wishlist.',
    productIds: wl.products,
    products
  });
};

// Multiple Delivery Addresses
export const getAddresses = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const addresses = store.db.addresses.filter((a) => a.user === req.user?._id);
  res.status(200).json({ success: true, addresses });
};

export const createAddress = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const { fullName, phone, addressLine1, addressLine2, city, state, pincode, label = 'Home', isDefault } = req.body;
  if (!fullName || !phone || !addressLine1 || !city || !state || !pincode) {
    res.status(400).json({ success: false, message: 'All mandatory address fields including 6-digit PIN code are required.' });
    return;
  }

  if (isDefault) {
    store.db.addresses.forEach((a) => {
      if (a.user === req.user?._id) a.isDefault = false;
    });
  }

  const newAddr: StoredAddress = {
    _id: `addr-${Date.now()}`,
    user: req.user._id,
    fullName: String(fullName).trim(),
    phone: String(phone).trim(),
    addressLine1: String(addressLine1).trim(),
    addressLine2: addressLine2 ? String(addressLine2).trim() : '',
    city: String(city).trim(),
    state: String(state).trim(),
    pincode: String(pincode).trim(),
    label: ['Home', 'Work', 'Other'].includes(label) ? label : 'Home',
    isDefault: Boolean(isDefault) || !store.db.addresses.some((a) => a.user === req.user?._id)
  };

  store.db.addresses.push(newAddr);
  store.save();

  res.status(201).json({ success: true, message: 'Delivery address saved.', address: newAddr });
};

export const deleteAddress = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized.' });
    return;
  }
  const idx = store.db.addresses.findIndex((a) => a._id === req.params.id && a.user === req.user?._id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Address not found.' });
    return;
  }
  store.db.addresses.splice(idx, 1);
  store.save();
  res.status(200).json({ success: true, message: 'Address deleted.' });
};
