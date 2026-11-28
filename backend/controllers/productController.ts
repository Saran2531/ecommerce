import { Request, Response } from 'express';
import { store, StoredProduct, StoredReview, computeTrendScore } from '../config/db.ts';
import { AuthRequest } from '../middleware/authMiddleware.ts';
import { realtimeHub } from '../services/realtimeService.ts';
import { sanitizeImageList, sanitizeSpecifications } from '../utils/urlValidation.ts';

export const getCategories = (_req: Request, res: Response): void => {
  const categories = store.db.categories.filter((c) => c.isActive);
  res.status(200).json({ success: true, categories });
};

export const getLiveTrending = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    ...realtimeHub.getLiveSnapshot()
  });
};

export const getSearchSuggestions = (req: Request, res: Response): void => {
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';
  if (!q) {
    res.status(200).json({ success: true, suggestions: [] });
    return;
  }

  const matches = store.db.products
    .filter(
      (p) =>
        p.isAvailable &&
        (p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q))
    )
    .slice(0, 6)
    .map((p) => ({
      _id: p._id,
      name: p.name,
      category: p.category,
      brand: p.brand,
      price: p.price,
      image: p.images[0]
    }));

  res.status(200).json({ success: true, suggestions: matches });
};

export const getProducts = (req: Request, res: Response): void => {
  const {
    search,
    category,
    brand,
    minPrice,
    maxPrice,
    minRating,
    sort,
    trending,
    bestSeller,
    inStock,
    page = '1',
    limit = '24'
  } = req.query;

  let results = store.db.products.filter((p) => p.isAvailable);

  if (search && typeof search === 'string' && search.trim()) {
    const q = search.toLowerCase().trim();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  if (category && typeof category === 'string' && category.toLowerCase() !== 'all') {
    results = results.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }

  if (brand && typeof brand === 'string' && brand.toLowerCase() !== 'all') {
    results = results.filter((p) => p.brand.toLowerCase() === brand.toLowerCase());
  }

  if (minPrice && !isNaN(Number(minPrice))) {
    results = results.filter((p) => p.price >= Number(minPrice));
  }

  if (maxPrice && !isNaN(Number(maxPrice))) {
    results = results.filter((p) => p.price <= Number(maxPrice));
  }

  if (minRating && !isNaN(Number(minRating))) {
    results = results.filter((p) => p.rating >= Number(minRating));
  }

  if (trending === 'true') {
    results = results.filter((p) => p.isTrending);
  }

  if (bestSeller === 'true') {
    results = results.filter((p) => p.isBestSeller);
  }

  if (inStock === 'true') {
    results = results.filter((p) => p.stock > 0);
  }

  if (sort === 'price-asc' || sort === 'price_asc') {
    results.sort((a, b) => a.price - b.price);
  } else if (sort === 'price-desc' || sort === 'price_desc') {
    results.sort((a, b) => b.price - a.price);
  } else if (sort === 'rating') {
    results.sort((a, b) => b.rating - a.rating);
  } else if (sort === 'popularity' || sort === 'popular') {
    results.sort((a, b) => b.unitsSoldToday - a.unitsSoldToday || b.numReviews - a.numReviews);
  } else if (sort === 'trending') {
    results.sort((a, b) => (b.trendScore || 0) - (a.trendScore || 0));
  } else if (sort === 'newest') {
    results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else {
    results.sort((a, b) => (b.trendScore || 0) - (a.trendScore || 0));
  }

  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  const limitNum = Math.max(1, parseInt(String(limit), 10) || 24);
  const total = results.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const paginated = results
    .slice((pageNum - 1) * limitNum, pageNum * limitNum)
    .map((p) => realtimeHub.enrichProduct(p));

  const availableBrands = Array.from(new Set(store.db.products.map((p) => p.brand)));

  res.status(200).json({
    success: true,
    total,
    page: pageNum,
    totalPages,
    brands: availableBrands,
    products: paginated
  });
};

export const getProductById = (req: Request, res: Response): void => {
  const product = store.db.products.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  const reviews = store.db.reviews
    .filter((r) => r.product === product._id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.status(200).json({ success: true, product: realtimeHub.enrichProduct(product), reviews });
};

export const createProduct = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  const { name, description, images, category, brand, mrp, price, stock, specifications, isTrending, isBestSeller } = req.body;
  if (!name || !description || !category || !brand || price === undefined || stock === undefined) {
    res.status(400).json({ success: false, message: 'Name, description, category, brand, price, and stock are required.' });
    return;
  }

  let sellerId = 'seller-1';
  let sellerName = 'BazaarKart Direct';

  if (req.user.role === 'seller') {
    const seller = store.db.sellers.find((s) => s.user === req.user?._id);
    if (!seller) {
      res.status(403).json({ success: false, message: 'Seller profile not found.' });
      return;
    }
    if (seller.approvalStatus !== 'approved') {
      res.status(403).json({ success: false, message: 'Your seller account is awaiting admin approval before listing products.' });
      return;
    }
    sellerId = seller._id;
    sellerName = seller.storeName;
  }

  const parsedPrice = Number(price);
  const parsedStock = Number(stock);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || !Number.isFinite(parsedStock) || !Number.isInteger(parsedStock) || parsedStock < 0) {
    res.status(400).json({ success: false, message: 'Price must be at least ₹1 and stock must be a non-negative integer.' });
    return;
  }

  const parsedMrp = mrp !== undefined ? Number(mrp) : Math.round(parsedPrice * 1.2);
  if (!Number.isFinite(parsedMrp) || parsedMrp < parsedPrice) {
    res.status(400).json({ success: false, message: 'MRP must be a valid number greater than or equal to selling price.' });
    return;
  }

  const imageList = sanitizeImageList(images);

  const now = new Date().toISOString();
  const newProduct: StoredProduct = {
    _id: `prod-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
    name: String(name).trim().slice(0, 180),
    description: String(description).trim().slice(0, 2000),
    images: imageList,
    category: String(category).trim().slice(0, 80),
    brand: String(brand).trim().slice(0, 80),
    mrp: parsedMrp,
    price: parsedPrice,
    stock: parsedStock,
    seller: sellerId,
    sellerName,
    specifications: sanitizeSpecifications(specifications),
    rating: 4.5,
    numReviews: 0,
    isAvailable: true,
    isTrending: Boolean(isTrending),
    isBestSeller: Boolean(isBestSeller),
    unitsSoldToday: 0,
    cartAddsToday: 0,
    viewsCount: 1,
    trendScore: 68,
    lastActivityAt: now,
    lastEventLabel: 'Just listed by seller',
    createdAt: now
  };

  store.db.products.unshift(newProduct);
  store.save();
  realtimeHub.recordEvent({
    type: 'product:created',
    product: newProduct,
    message: `New listing by ${sellerName}`
  });
  realtimeHub.broadcastCatalogChange('created', newProduct._id, newProduct);

  res.status(201).json({ success: true, message: 'Product listed successfully.', product: realtimeHub.enrichProduct(newProduct) });
};

export const updateProduct = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  const product = store.db.products.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  // Ownership validation for sellers
  if (req.user.role === 'seller') {
    const seller = store.db.sellers.find((s) => s.user === req.user?._id);
    if (!seller || product.seller !== seller._id) {
      res.status(403).json({ success: false, message: 'You can only edit your own listed products.' });
      return;
    }
  }

  const fields = req.body;
  if (fields.name !== undefined && typeof fields.name === 'string' && fields.name.trim()) {
    product.name = fields.name.trim().slice(0, 180);
  }
  if (fields.description !== undefined && typeof fields.description === 'string') {
    product.description = fields.description.trim().slice(0, 2000);
  }
  if (fields.category !== undefined && typeof fields.category === 'string' && fields.category.trim()) {
    product.category = fields.category.trim().slice(0, 80);
  }
  if (fields.brand !== undefined && typeof fields.brand === 'string' && fields.brand.trim()) {
    product.brand = fields.brand.trim().slice(0, 80);
  }
  if (fields.price !== undefined) {
    const p = Number(fields.price);
    if (!Number.isFinite(p) || p < 1) {
      res.status(400).json({ success: false, message: 'Price must be a valid positive number.' });
      return;
    }
    product.price = p;
  }
  if (fields.mrp !== undefined) {
    const m = Number(fields.mrp);
    if (!Number.isFinite(m) || m < product.price) {
      res.status(400).json({ success: false, message: 'MRP must be at least equal to selling price.' });
      return;
    }
    product.mrp = m;
  }
  if (fields.stock !== undefined) {
    const s = Number(fields.stock);
    if (!Number.isFinite(s) || !Number.isInteger(s) || s < 0) {
      res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
      return;
    }
    product.stock = s;
  }
  if (fields.isAvailable !== undefined) product.isAvailable = Boolean(fields.isAvailable);
  if (Array.isArray(fields.images) && fields.images.length > 0) {
    product.images = sanitizeImageList(fields.images, product.images[0]);
  }
  if (fields.specifications && typeof fields.specifications === 'object') {
    product.specifications = sanitizeSpecifications(fields.specifications);
  }

  product.lastActivityAt = new Date().toISOString();
  product.lastEventLabel = 'Price or stock updated live';
  product.trendScore = computeTrendScore(product);
  store.save();
  realtimeHub.recordEvent({
    type: 'product:updated',
    product,
    message: `Updated · ₹${product.price.toLocaleString('en-IN')} (${product.stock} in stock)`
  });
  realtimeHub.broadcastProductUpdate(product._id);
  res.status(200).json({ success: true, message: 'Product updated.', product: realtimeHub.enrichProduct(product) });
};

export const deleteProduct = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  const idx = store.db.products.findIndex((p) => p._id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  const product = store.db.products[idx];
  if (req.user.role === 'seller') {
    const seller = store.db.sellers.find((s) => s.user === req.user?._id);
    if (!seller || product.seller !== seller._id) {
      res.status(403).json({ success: false, message: 'You can only delete your own listed products.' });
      return;
    }
  }

  store.db.products.splice(idx, 1);
  store.save();
  realtimeHub.broadcastCatalogChange('deleted', product._id);
  res.status(200).json({ success: true, message: 'Product removed.' });
};

export const addProductReview = (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Please sign in to post a review.' });
    return;
  }

  const product = store.db.products.find((p) => p._id === req.params.id);
  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  const { rating, comment } = req.body;
  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5 || !comment || !String(comment).trim()) {
    res.status(400).json({ success: false, message: 'Rating (1–5) and review comment are required.' });
    return;
  }

  const hasPurchased = store.db.orders.some(
    (o) =>
      o.user === req.user?._id &&
      o.orderStatus !== 'Cancelled' &&
      o.orderItems.some((item) => item.product === product._id)
  );

  const review: StoredReview = {
    _id: `rev-${Date.now()}`,
    product: product._id,
    user: req.user._id,
    userName: req.user.name,
    rating: numRating,
    comment: String(comment).trim(),
    verifiedPurchase: hasPurchased,
    createdAt: new Date().toISOString()
  };

  store.db.reviews.unshift(review);

  // Recalculate product rating cleanly
  const productReviews = store.db.reviews.filter((r) => r.product === product._id);
  const avg = productReviews.reduce((acc, r) => acc + r.rating, 0) / productReviews.length;
  product.rating = Number(avg.toFixed(1));
  product.numReviews = Math.max(product.numReviews + 1, productReviews.length);
  product.lastActivityAt = new Date().toISOString();
  product.lastEventLabel = `New ${numRating}★ review by ${req.user.name.split(' ')[0]}`;
  product.trendScore = computeTrendScore(product);

  store.save();
  realtimeHub.recordEvent({
    type: 'review:added',
    product,
    message: `${req.user.name.split(' ')[0]} rated ${numRating}★`
  });
  realtimeHub.broadcastProductUpdate(product._id);
  res.status(201).json({ success: true, message: 'Review published.', review, product: realtimeHub.enrichProduct(product) });
};
