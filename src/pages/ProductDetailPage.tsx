import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FiShoppingBag,
  FiZap,
  FiHeart,
  FiStar,
  FiTruck,
  FiShield,
  FiArrowLeft,
  FiMaximize2,
  FiZoomIn,
  FiChevronLeft,
  FiChevronRight,
  FiX,
  FiEye,
  FiTrendingUp,
  FiMinus,
  FiPlus
} from 'react-icons/fi';
import { productService, aiService } from '../services/api.ts';
import { Product, Review } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { ProductImage } from '../components/ProductImage.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { formatINR, calcDiscountPercent, recordBrowsingHistory } from '../utils/currency.ts';

interface ProductDetailPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

type StudioSurface = 'light' | 'stone' | 'slate';

const SURFACE_CLASSES: Record<StudioSurface, string> = {
  light: 'bg-[#EAEAE5]',
  stone: 'bg-[#E6DFD1]',
  slate: 'bg-[#1D2418]'
};

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ onOpenAuth }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { watchProduct, unwatchProduct, mergeLiveProduct } = useRealtime();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [studioSurface, setStudioSurface] = useState<StudioSurface>('light');
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setSelectedImage(0);
    setStudioSurface('light');
    setZoomActive(false);
    setLightboxOpen(false);
    setQuantity(1);
    recordBrowsingHistory(id);
    watchProduct(id);

    Promise.all([productService.getProductById(id), aiService.getSimilarProducts(id)])
      .then(([prodRes, simRes]) => {
        if (!active) return;
        if (prodRes.success) {
          setProduct(prodRes.product);
          setReviews(prodRes.reviews);
        }
        if (simRes.success) {
          setSimilar(simRes.products.slice(0, 4));
        }
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      unwatchProduct(id);
    };
  }, [id, watchProduct, unwatchProduct]);

  useEffect(() => {
    if (!lightboxOpen || !product) return;
    const totalImgs = Math.max(1, product.images.length);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') setSelectedImage((i) => (i + 1) % totalImgs);
      if (e.key === 'ArrowLeft') setSelectedImage((i) => (i - 1 + totalImgs) % totalImgs);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen, product]);

  const handleGalleryMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white border border-black/5 rounded-[32px] p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-96 bg-[#EAEAE5] rounded-[28px]" />
          <div className="lg:col-span-7 space-y-4">
            <div className="h-7 bg-[#EAEAE5] rounded-full w-3/4" />
            <div className="h-9 bg-[#EAEAE5] rounded-full w-1/3" />
            <div className="h-24 bg-[#EAEAE5] rounded-3xl w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display text-xl font-bold text-[#111111]">Product not found</h2>
        <Link to="/products" className="inline-block px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const liveProduct = mergeLiveProduct(product);
  const images = liveProduct.images.length > 0 ? liveProduct.images : ['/assets/products/smartphone.svg'];
  const currentSrc = images[selectedImage] || images[0];
  const currentIsSvg = currentSrc.endsWith('.svg');
  const discount = calcDiscountPercent(liveProduct.mrp, liveProduct.price);
  const isWishlisted = wishlistIds.includes(liveProduct._id);
  const outOfStock = liveProduct.stock <= 0;
  const specEntries = Object.entries(liveProduct.specifications || {});
  const angleLabels = ['Studio Photo', 'Detail & Anatomy', 'Alternate View'];

  const handleAddToCart = async () => {
    await addToCart(liveProduct, quantity);
  };

  const handleBuyNow = async () => {
    const ok = await addToCart(liveProduct, quantity);
    if (ok) {
      navigate('/checkout');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onOpenAuth('login');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await productService.addReview(liveProduct._id, {
        rating: reviewRating,
        comment: reviewComment
      });
      if (res.success) {
        setReviews((prev) => [res.review, ...prev]);
        setProduct(res.product);
        setReviewComment('');
        showToast('Thank you! Your review has been published.', 'success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="bg-[#F4F4F0] py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2.5 text-xs text-[#666660]">
          <Link to="/" className="hover:text-[#111111] font-medium">
            Home
          </Link>
          <span>/</span>
          <Link
            to={`/products?category=${encodeURIComponent(liveProduct.category)}`}
            className="hover:text-[#111111] font-medium"
          >
            {liveProduct.category}
          </Link>
          <span>/</span>
          <span className="text-[#111111] font-semibold truncate">{liveProduct.name}</span>
        </div>

        {/* Main Studio Split Layout (Matches Right Mockup Screen) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sticky Studio Gallery Stage */}
          <div className="lg:col-span-5 lg:sticky lg:top-22 space-y-4">
            <div
              onMouseEnter={() => setZoomActive(true)}
              onMouseLeave={() => setZoomActive(false)}
              onMouseMove={handleGalleryMouseMove}
              onClick={() => setLightboxOpen(true)}
              className={`aspect-square rounded-[32px] border border-black/5 flex items-center justify-center relative overflow-hidden cursor-zoom-in transition-colors duration-200 ${
                currentIsSvg ? `${SURFACE_CLASSES[studioSurface]} p-8` : 'bg-[#EAEAE5]'
              }`}
            >
              {/* Circular White Back Button (Top-Left, Matches Mockup) */}
              <button
                type="button"
                aria-label="Go back"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(-1);
                }}
                className="absolute top-4 left-4 z-10 w-11 h-11 rounded-full bg-white text-[#111111] hover:bg-[#111111] hover:text-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
              >
                <FiArrowLeft className="w-4 h-4" />
              </button>

              {/* Circular Wishlist Button (Top-Right, Matches Mockup) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWishlist(liveProduct);
                }}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`absolute top-4 right-4 z-10 w-11 h-11 rounded-full shadow-sm flex items-center justify-center transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                }`}
              >
                <FiHeart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>

              <div
                style={{
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: zoomActive ? 'scale(2.1)' : 'scale(1)'
                }}
                className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out will-change-transform"
              >
                <ProductImage
                  src={currentSrc}
                  alt={`${liveProduct.name} - ${angleLabels[selectedImage] || 'Studio View'}`}
                  className={
                    currentIsSvg
                      ? 'w-full h-full object-contain drop-shadow-[0_18px_24px_rgba(17,17,17,0.16)]'
                      : 'w-full h-full object-cover'
                  }
                />
              </div>

              {/* Bottom Stage Controls */}
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none">
                <span className="px-3 py-1.5 rounded-full bg-white/95 text-[11px] font-semibold text-[#111111] inline-flex items-center gap-1.5 shadow-xs">
                  <FiZoomIn className="w-3.5 h-3.5 text-[#3A4D28]" />
                  <span>{zoomActive ? '2.1x Zoom' : 'Hover to Zoom'}</span>
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxOpen(true);
                  }}
                  aria-label="Open fullscreen product gallery"
                  className="pointer-events-auto w-10 h-10 rounded-full bg-white/95 hover:bg-[#111111] hover:text-white text-[#111111] inline-flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                >
                  <FiMaximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Thumbnail Rail + Studio Surface Dots */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`px-2.5 py-1.5 rounded-2xl border bg-white cursor-pointer shrink-0 flex items-center gap-2 transition-all ${
                      selectedImage === idx
                        ? 'border-[#111111] ring-1 ring-[#111111]'
                        : 'border-black/8 hover:border-black/25'
                    }`}
                  >
                    <ProductImage
                      src={img}
                      alt={`${liveProduct.name} ${idx + 1}`}
                      className={`w-10 h-10 rounded-xl bg-[#EAEAE5] ${
                        img.endsWith('.svg') ? 'object-contain p-1' : 'object-cover'
                      }`}
                    />
                    <span className="text-[11px] font-semibold text-[#111111] pr-1">
                      {angleLabels[idx] || `Angle ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>

              {currentIsSvg && (
                <div
                  aria-label="Studio lighting backdrop"
                  className="flex items-center gap-1.5 p-1 bg-white border border-black/8 rounded-full"
                >
                  {(
                    [
                      ['light', '#EAEAE5', 'Light studio'],
                      ['stone', '#D9CBB3', 'Warm stone'],
                      ['slate', '#26341B', 'Dark forest']
                    ] as const
                  ).map(([surfaceKey, hex, title]) => (
                    <button
                      key={surfaceKey}
                      type="button"
                      title={title}
                      aria-label={title}
                      onClick={() => setStudioSurface(surfaceKey)}
                      style={{ backgroundColor: hex }}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        studioSurface === surfaceKey ? 'ring-2 ring-offset-2 ring-[#111111] scale-105' : 'opacity-80'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Crisp White Purchase Panel (Matches Bottom/Right Card in Mockup) */}
          <div className="lg:col-span-7 bg-white border border-black/5 rounded-[32px] p-6 sm:p-8 space-y-6 relative shadow-2xs">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#666660]">
                  {liveProduct.brand} · Sold by <span className="text-[#3A4D28] font-bold">{liveProduct.sellerName}</span>
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111] leading-tight">
                  {liveProduct.name}
                </h1>
                <div className="flex items-center flex-wrap gap-2.5 text-xs pt-0.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3A4D28] text-white font-bold tabular-nums">
                    {liveProduct.rating.toFixed(1)}
                    <FiStar className="w-3 h-3 fill-white" />
                  </span>
                  <span className="text-[#666660] font-medium tabular-nums">
                    {liveProduct.numReviews.toLocaleString('en-IN')} Ratings &amp; Reviews
                  </span>
                </div>
              </div>

              {/* Signature Circular Black Bag Quick-Add Button */}
              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAddToCart}
                aria-label="Quick add to shopping bag"
                className="w-12 h-12 rounded-full bg-[#111111] hover:bg-[#3A4D28] disabled:bg-black/15 text-white shrink-0 flex items-center justify-center shadow-md transition-colors cursor-pointer"
              >
                <FiShoppingBag className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#575752] leading-relaxed">{liveProduct.description}</p>

            {/* Price + Discount Pill + Circular Quantity Stepper (Matches Mockup Bottom Row) */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-black/5">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display text-3xl font-extrabold text-[#111111] tabular-nums">
                    {formatINR(liveProduct.price)}
                  </span>
                  {discount > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#111111] text-white text-xs font-bold tabular-nums">
                      -{discount}%
                    </span>
                  )}
                  {liveProduct.mrp > liveProduct.price && (
                    <span className="text-sm text-[#8A8A82] line-through tabular-nums">
                      {formatINR(liveProduct.mrp)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#666660]">
                  Inclusive of GST ·{' '}
                  <span className={outOfStock ? 'text-red-600 font-semibold' : 'text-[#3A4D28] font-semibold'}>
                    {outOfStock ? 'Currently Out of Stock' : `${liveProduct.stock} units ready to dispatch`}
                  </span>
                </p>
              </div>

              {/* Tactile Circular Stepper */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 rounded-full bg-[#F4F4F0] hover:bg-[#EAEAE5] text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <FiMinus className="w-4 h-4" />
                </button>
                <span className="font-display text-base font-bold text-[#111111] w-6 text-center tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(liveProduct.stock || 1, q + 1))}
                  className="w-10 h-10 rounded-full bg-[#F4F4F0] hover:bg-[#EAEAE5] text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <FiPlus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Primary Rounded-Full CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAddToCart}
                className="py-3.5 px-6 bg-[#111111] hover:bg-[#27351B] disabled:bg-black/15 disabled:text-black/40 text-white text-sm font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FiShoppingBag className="w-4 h-4" />
                <span>Add to Bag</span>
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={handleBuyNow}
                className="py-3.5 px-6 bg-[#3A4D28] hover:bg-[#27351B] disabled:bg-black/15 disabled:text-black/40 text-white text-sm font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FiZap className="w-4 h-4" />
                <span>Buy Now</span>
              </button>
            </div>

            {/* Live Demand Telemetry Strip */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-[#F4F4F0] rounded-2xl text-xs">
              <div>
                <p className="text-[11px] font-medium text-[#666660] flex items-center gap-1">
                  <FiEye className="w-3.5 h-3.5 text-[#3A4D28]" />
                  <span>Viewing Now</span>
                </p>
                <p className="font-display text-base font-extrabold text-[#111111] mt-0.5 tabular-nums">
                  {Math.max(1, liveProduct.activeViewers ?? 1)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#666660] flex items-center gap-1">
                  <FiShoppingBag className="w-3.5 h-3.5 text-[#3A4D28]" />
                  <span>Sold Today</span>
                </p>
                <p className="font-display text-base font-extrabold text-[#111111] mt-0.5 tabular-nums">
                  {(liveProduct.unitsSoldToday ?? 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#666660] flex items-center gap-1">
                  <FiTrendingUp className="w-3.5 h-3.5 text-[#3A4D28]" />
                  <span>Trend Score</span>
                </p>
                <p className="font-display text-base font-extrabold text-[#111111] mt-0.5 tabular-nums">
                  {liveProduct.trendScore ?? 75}/100
                </p>
              </div>
            </div>

            {/* Trust Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#575752]">
              <div className="p-3.5 bg-[#F4F4F0] rounded-2xl flex items-center gap-2.5">
                <FiTruck className="w-4 h-4 text-[#3A4D28] shrink-0" />
                <span>Pan-India Delivery · Cash on Delivery available</span>
              </div>
              <div className="p-3.5 bg-[#F4F4F0] rounded-2xl flex items-center gap-2.5">
                <FiShield className="w-4 h-4 text-[#3A4D28] shrink-0" />
                <span>7-Day Replacement &amp; Verified Seller Warranty</span>
              </div>
            </div>

            {/* Specifications Table */}
            {specEntries.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#111111]">Specifications</h2>
                <div className="border border-black/8 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-black/5">
                      {specEntries.map(([key, val]) => (
                        <tr key={key}>
                          <td className="px-4 py-3 bg-[#F4F4F0] font-semibold text-[#575752] w-1/3">{key}</td>
                          <td className="px-4 py-3 text-[#111111] font-medium">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Reviews Section */}
        <section className="bg-white border border-black/5 rounded-[32px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#111111]">Write a Customer Review</h2>
            <form onSubmit={handleReviewSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">Rating</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        reviewRating >= star
                          ? 'bg-[#111111] text-white'
                          : 'bg-[#F4F4F0] text-[#575752] hover:text-[#111111]'
                      }`}
                    >
                      <span>{star}</span>
                      <FiStar className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">Review Comment</label>
                <textarea
                  rows={3}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share product quality, delivery experience, or value for money..."
                  className="w-full px-4 py-3 text-xs border border-black/10 rounded-2xl bg-[#F4F4F0] outline-none focus:border-[#111111]"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-6 py-2.5 bg-[#111111] hover:bg-[#3A4D28] text-white text-xs font-bold rounded-full cursor-pointer transition-colors"
              >
                {submittingReview ? 'Submitting...' : isAuthenticated ? 'Submit Review' : 'Sign In to Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#111111]">
              Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-[#666660]">No reviews written yet. Be the first to share feedback!</p>
            ) : (
              <div className="divide-y divide-black/5">
                {reviews.map((rev) => (
                  <div key={rev._id} className="py-4 space-y-1.5">
                    <div className="flex items-center gap-2.5 text-xs">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3A4D28] text-white font-bold tabular-nums">
                        {rev.rating} <FiStar className="w-3 h-3 fill-white" />
                      </span>
                      <span className="font-bold text-[#111111]">{rev.userName}</span>
                      {rev.verifiedPurchase && (
                        <span className="text-[11px] font-semibold text-[#3A4D28]">Verified Buyer</span>
                      )}
                      <span className="text-[#8A8A82] ml-auto">
                        {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-[#575752] leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Similar Products */}
        {similar.length > 0 && (
          <section className="space-y-5">
            <h2 className="font-display text-2xl font-extrabold text-[#111111]">Similar Products</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similar.map((item) => (
                <ProductCard key={item._id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Studio Lightbox Modal */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs">
          <div className="relative w-full max-w-4xl bg-white rounded-[32px] overflow-hidden shadow-2xl border border-black/10">
            <div className="px-6 py-4 border-b border-black/5 flex items-center justify-between text-xs">
              <div>
                <p className="font-display font-bold text-[#111111] truncate max-w-md">{liveProduct.name}</p>
                <p className="text-[#666660]">
                  {angleLabels[selectedImage] || `Angle ${selectedImage + 1}`} · Image {selectedImage + 1} of{' '}
                  {images.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close lightbox"
                className="w-9 h-9 rounded-full bg-[#F4F4F0] hover:bg-[#111111] hover:text-white text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`relative h-[60vh] flex items-center justify-center ${
                currentIsSvg ? `${SURFACE_CLASSES[studioSurface]} p-8` : 'bg-[#EAEAE5]'
              }`}
            >
              <ProductImage
                src={currentSrc}
                alt={liveProduct.name}
                className={
                  currentIsSvg
                    ? 'max-h-full max-w-full object-contain drop-shadow-[0_20px_28px_rgba(17,17,17,0.22)]'
                    : 'w-full h-full object-contain'
                }
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous angle"
                    onClick={() => setSelectedImage((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-4 w-10 h-10 rounded-full bg-white/95 hover:bg-[#111111] hover:text-white text-[#111111] shadow flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FiChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next angle"
                    onClick={() => setSelectedImage((i) => (i + 1) % images.length)}
                    className="absolute right-4 w-10 h-10 rounded-full bg-white/95 hover:bg-[#111111] hover:text-white text-[#111111] shadow flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FiChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="px-6 py-4 bg-[#F4F4F0] border-t border-black/5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`w-14 h-14 rounded-2xl border bg-white cursor-pointer overflow-hidden ${
                      img.endsWith('.svg') ? 'p-1.5' : ''
                    } ${selectedImage === idx ? 'border-[#111111] ring-1 ring-[#111111]' : 'border-black/10 opacity-75'}`}
                  >
                    <ProductImage
                      src={img}
                      alt={`Thumb ${idx + 1}`}
                      className={`w-full h-full ${img.endsWith('.svg') ? 'object-contain' : 'object-cover'}`}
                    />
                  </button>
                ))}
              </div>
              <span className="font-display text-sm font-extrabold text-[#111111] tabular-nums">
                {formatINR(liveProduct.price)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
