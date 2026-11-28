import express, { Response } from 'express';
import {
  getWishlist,
  toggleWishlist,
  getAddresses,
  createAddress,
  deleteAddress
} from '../controllers/cartController.ts';
import { getMyComplaints, createComplaint } from '../controllers/orderController.ts';
import {
  getSellerDashboard,
  updateSellerOrderStatus,
  uploadProductImage,
  getAdminDashboard,
  toggleUserActive,
  updateSellerApproval,
  adminUpdateOrder,
  manageCategory,
  deleteCategory,
  createCoupon,
  deleteCoupon,
  updateComplaintStatus,
  updateCommissionRate,
  getDeliveryDashboard,
  updateDeliveryStatus
} from '../controllers/roleControllers.ts';
import { protect, authorizeRoles, optionalAuth, AuthRequest } from '../middleware/authMiddleware.ts';
import { store } from '../config/db.ts';
import { parseNaturalLanguageSearch, runShoppingAssistant, getSimilarProducts } from '../services/aiService.ts';

export const wishlistRouter = express.Router();
wishlistRouter.use(protect);
wishlistRouter.get('/', getWishlist);
wishlistRouter.post('/:productId', toggleWishlist);

export const addressRouter = express.Router();
addressRouter.use(protect);
addressRouter.get('/', getAddresses);
addressRouter.post('/', createAddress);
addressRouter.delete('/:id', deleteAddress);

export const complaintRouter = express.Router();
complaintRouter.use(protect);
complaintRouter.get('/my', getMyComplaints);
complaintRouter.post('/', createComplaint);

export const sellerRouter = express.Router();
sellerRouter.use(protect, authorizeRoles('seller', 'admin'));
sellerRouter.get('/dashboard', getSellerDashboard);
sellerRouter.put('/orders/:id/status', updateSellerOrderStatus);
sellerRouter.post('/upload-image', uploadProductImage);

export const adminRouter = express.Router();
adminRouter.use(protect, authorizeRoles('admin'));
adminRouter.get('/dashboard', getAdminDashboard);
adminRouter.put('/users/:id/toggle', toggleUserActive);
adminRouter.put('/sellers/:id/approval', updateSellerApproval);
adminRouter.put('/orders/:id', adminUpdateOrder);
adminRouter.post('/categories', manageCategory);
adminRouter.delete('/categories/:id', deleteCategory);
adminRouter.post('/coupons', createCoupon);
adminRouter.delete('/coupons/:id', deleteCoupon);
adminRouter.put('/complaints/:id', updateComplaintStatus);
adminRouter.put('/commission', updateCommissionRate);

export const deliveryRouter = express.Router();
deliveryRouter.use(protect, authorizeRoles('delivery', 'admin'));
deliveryRouter.get('/dashboard', getDeliveryDashboard);
deliveryRouter.put('/orders/:id/status', updateDeliveryStatus);

export const aiRouter = express.Router();

aiRouter.post('/search', async (req: AuthRequest, res: Response) => {
  try {
    const query = String(req.body.query || '').trim();
    if (!query) {
      res.status(400).json({ success: false, message: 'Search query is required.' });
      return;
    }
    const categories = store.db.categories.filter((c) => c.isActive).map((c) => c.name);
    const intent = await parseNaturalLanguageSearch(query, categories);

    let matched = store.db.products.filter((p) => p.isAvailable);
    if (intent.category) {
      matched = matched.filter((p) => p.category.toLowerCase() === intent.category?.toLowerCase());
    }
    if (intent.maxPrice !== undefined) {
      matched = matched.filter((p) => p.price <= intent.maxPrice!);
    }
    if (intent.minPrice !== undefined) {
      matched = matched.filter((p) => p.price >= intent.minPrice!);
    }
    if (intent.keywords.length > 0) {
      const kwMatches = matched.filter((p) =>
        intent.keywords.some(
          (kw) =>
            p.name.toLowerCase().includes(kw) ||
            p.brand.toLowerCase().includes(kw) ||
            p.category.toLowerCase().includes(kw) ||
            p.description.toLowerCase().includes(kw)
        )
      );
      if (kwMatches.length > 0) matched = kwMatches;
    }

    if (intent.sortBy === 'price-asc') matched.sort((a, b) => a.price - b.price);
    else if (intent.sortBy === 'price-desc') matched.sort((a, b) => b.price - a.price);
    else if (intent.sortBy === 'rating') matched.sort((a, b) => b.rating - a.rating);

    res.status(200).json({ success: true, intent, products: matched });
  } catch (err) {
    res.status(500).json({ success: false, message: 'AI search failed.', error: (err as Error).message });
  }
});

aiRouter.post('/assistant', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const message = String(req.body.message || '').trim();
    if (!message) {
      res.status(400).json({ success: false, message: 'Message is required.' });
      return;
    }

    const userOrdersSummary = req.user
      ? store.db.orders
          .filter((o) => o.user === req.user?._id)
          .slice(0, 3)
          .map((o) => `${o._id}: ${o.orderStatus}, ₹${o.totalAmount}`)
          .join('; ')
      : '';

    const result = await runShoppingAssistant(message, store.db.products, userOrdersSummary);
    const recommendedProducts = result.recommendedProductIds
      .map((id) => store.db.products.find((p) => p._id === id))
      .filter((p) => p !== undefined);

    res.status(200).json({ success: true, reply: result.reply, products: recommendedProducts });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Assistant unavailable.', error: (err as Error).message });
  }
});

aiRouter.get('/recommendations', optionalAuth, (req: AuthRequest, res: Response) => {
  const recentIdsParam = typeof req.query.recent === 'string' ? req.query.recent.split(',').filter(Boolean) : [];
  const purchasedCategories = new Set<string>();

  if (req.user) {
    for (const ord of store.db.orders.filter((o) => o.user === req.user?._id)) {
      for (const item of ord.orderItems) {
        const prod = store.db.products.find((p) => p._id === item.product);
        if (prod) purchasedCategories.add(prod.category);
      }
    }
  }
  for (const id of recentIdsParam) {
    const prod = store.db.products.find((p) => p._id === id);
    if (prod) purchasedCategories.add(prod.category);
  }

  let recommended = store.db.products.filter(
    (p) => p.isAvailable && !recentIdsParam.includes(p._id)
  );

  if (purchasedCategories.size > 0) {
    recommended.sort((a, b) => {
      const aScore = (purchasedCategories.has(a.category) ? 10 : 0) + a.rating;
      const bScore = (purchasedCategories.has(b.category) ? 10 : 0) + b.rating;
      return bScore - aScore;
    });
  } else {
    recommended.sort((a, b) => (b.isTrending ? 1 : 0) - (a.isTrending ? 1 : 0) || b.rating - a.rating);
  }

  res.status(200).json({ success: true, products: recommended.slice(0, 4) });
});

aiRouter.get('/similar/:productId', (req: AuthRequest, res: Response) => {
  const product = store.db.products.find((p) => p._id === req.params.productId);
  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }
  const similar = getSimilarProducts(product, store.db.products);
  res.status(200).json({ success: true, products: similar });
});
