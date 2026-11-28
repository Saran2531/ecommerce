import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiArrowRight,
  FiTruck,
  FiShield,
  FiRefreshCw,
  FiCreditCard,
  FiMaximize2,
  FiTrendingUp,
  FiActivity,
  FiShoppingBag,
  FiEye,
  FiStar
} from 'react-icons/fi';
import { productService } from '../services/api.ts';
import { Category, Product } from '../types/index.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { ProductImage } from '../components/ProductImage.tsx';
import { useQuickView } from '../context/QuickViewContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { formatINR, calcDiscountPercent } from '../utils/currency.ts';

type PulseTab = 'trending' | 'sold' | 'views' | 'rating';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { openQuickView } = useQuickView();
  const { addToCart } = useCart();
  const { connected, snapshot, recentEvents, mergeLiveProduct } = useRealtime();

  const [categories, setCategories] = useState<Category[]>([]);
  const [catalogTrending, setCatalogTrending] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [heroSpotIndex, setHeroSpotIndex] = useState<number>(0);
  const [pulseTab, setPulseTab] = useState<PulseTab>('trending');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadHome = async () => {
      try {
        const [catRes, trendRes, bestRes] = await Promise.all([
          productService.getCategories(),
          productService.getProducts({ sort: 'trending', limit: 12 }),
          productService.getProducts({ bestSeller: true, limit: 4 })
        ]);
        if (!active) return;
        if (catRes.success) setCategories(catRes.categories);
        if (trendRes.success) setCatalogTrending(trendRes.products);
        if (bestRes.success) setBestSellers(bestRes.products);
      } catch {
        // handled via empty fallback
      } finally {
        if (active) setLoading(false);
      }
    };
    loadHome();
    return () => {
      active = false;
    };
  }, []);

  const mergedTrendingPool = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of catalogTrending) {
      map.set(p._id, mergeLiveProduct(p));
    }
    for (const p of snapshot.trendingProducts) {
      map.set(p._id, mergeLiveProduct(p));
    }
    return Array.from(map.values());
  }, [catalogTrending, snapshot.trendingProducts, mergeLiveProduct]);

  const pulseProducts = useMemo(() => {
    const filtered =
      selectedCategory === 'All'
        ? [...mergedTrendingPool]
        : mergedTrendingPool.filter((p) => p.category === selectedCategory);

    if (pulseTab === 'sold') {
      filtered.sort((a, b) => (b.unitsSoldToday ?? 0) - (a.unitsSoldToday ?? 0));
    } else if (pulseTab === 'views') {
      filtered.sort(
        (a, b) =>
          (b.activeViewers ?? 0) * 10 + (b.viewsCount ?? 0) - ((a.activeViewers ?? 0) * 10 + (a.viewsCount ?? 0))
      );
    } else if (pulseTab === 'rating') {
      filtered.sort((a, b) => b.rating - a.rating || b.numReviews - a.numReviews);
    } else {
      filtered.sort((a, b) => (b.trendScore ?? 0) - (a.trendScore ?? 0));
    }
    return filtered.slice(0, 4);
  }, [mergedTrendingPool, pulseTab, selectedCategory]);

  const heroFeatured = useMemo(() => {
    return [...mergedTrendingPool]
      .sort((a, b) => (b.trendScore ?? 0) - (a.trendScore ?? 0))
      .slice(0, 4);
  }, [mergedTrendingPool]);

  const activeHeroProduct = heroFeatured[heroSpotIndex] || heroFeatured[0] || null;
  const activeHeroImage = activeHeroProduct?.images[0] || '/assets/products/hero-banner.svg';
  const activeHeroIsSvg = activeHeroImage.endsWith('.svg');
  const activeHeroDiscount = activeHeroProduct ? calcDiscountPercent(activeHeroProduct.mrp, activeHeroProduct.price) : 0;

  return (
    <div className="bg-[#F4F4F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-14">
        {/* Section 1: Botanical Olive Hero Campaign with Floating White Spotlight Card */}
        <section className="relative rounded-[32px] bg-gradient-to-br from-[#27351B] via-[#445731] to-[#233018] text-white p-6 sm:p-10 lg:p-12 overflow-hidden shadow-[0_24px_60px_-24px_rgba(35,48,24,0.55)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Editorial Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 text-xs font-medium text-[#E4ECD8]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <span
                    className={`w-2 h-2 rounded-full ${connected ? 'bg-[#9ED068]' : 'bg-amber-400'}`}
                    aria-hidden="true"
                  />
                  {connected ? 'Exclusive Live Drop' : 'Syncing Live Catalog'}
                </span>
                {snapshot.totalUnitsSoldToday > 0 && (
                  <span className="text-[#CBD8BA] tabular-nums">
                    · {snapshot.totalUnitsSoldToday.toLocaleString('en-IN')} units sold today
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-white tracking-tight leading-[1.06] [text-wrap:balance]">
                Make Space For Something Better
              </h1>

              <p className="text-sm sm:text-base text-[#DCE5CF] leading-relaxed max-w-xl">
                Curated electronics, modern living essentials, and verified multi-seller drops priced transparently in INR with Razorpay &amp; Cash on Delivery across India.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/products?sort=trending')}
                  className="px-7 py-3.5 bg-white hover:bg-[#F4F4F0] text-[#111111] text-sm font-bold rounded-full flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <span>Shop More</span>
                  <FiArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="px-6 py-3.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 text-sm font-semibold rounded-full transition-colors cursor-pointer"
                >
                  Explore Catalog
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-white/15 text-xs text-[#DCE5CF]">
                <div className="flex items-center gap-2">
                  <FiTruck className="w-4 h-4 text-[#B7D691] shrink-0" />
                  <span>Free Delivery ₹499+</span>
                </div>
                <div className="flex items-center gap-2">
                  <FiShield className="w-4 h-4 text-[#B7D691] shrink-0" />
                  <span>Verified Sellers</span>
                </div>
                <div className="flex items-center gap-2">
                  <FiCreditCard className="w-4 h-4 text-[#B7D691] shrink-0" />
                  <span>Razorpay &amp; COD</span>
                </div>
                <div className="flex items-center gap-2">
                  <FiRefreshCw className="w-4 h-4 text-[#B7D691] shrink-0" />
                  <span>7-Day Returns</span>
                </div>
              </div>
            </div>

            {/* Right Floating White Product Spotlight Card (inspired directly by center mockup) */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-5">
              {activeHeroProduct ? (
                <div className="relative w-full max-w-sm pb-6">
                  <div
                    onClick={() => navigate(`/product/${activeHeroProduct._id}`)}
                    className="bg-white text-[#111111] rounded-[28px] p-4 pb-10 shadow-2xl cursor-pointer group transition-transform duration-200 hover:-translate-y-1"
                  >
                    <div
                      className={`relative aspect-[4/3] rounded-[22px] overflow-hidden ${
                        activeHeroIsSvg ? 'bg-[#F4F4F0] p-5' : 'bg-[#EAEAE5]'
                      }`}
                    >
                      <ProductImage
                        src={activeHeroImage}
                        alt={activeHeroProduct.name}
                        className={`w-full h-full transition-transform duration-300 group-hover:scale-105 ${
                          activeHeroIsSvg ? 'object-contain' : 'object-cover'
                        }`}
                      />
                      {activeHeroDiscount > 0 && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-bold tabular-nums">
                          -{activeHeroDiscount}%
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label="Quick view featured product"
                        onClick={(e) => {
                          e.stopPropagation();
                          openQuickView(activeHeroProduct);
                        }}
                        className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white/95 hover:bg-[#111111] text-[#111111] hover:text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                      >
                        <FiMaximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="pt-4 px-2 text-center space-y-1">
                      <p className="text-[11px] text-[#666660] font-medium">
                        {activeHeroProduct.brand} · {activeHeroProduct.category}
                      </p>
                      <h2 className="font-display text-base font-bold text-[#111111] line-clamp-1">
                        {activeHeroProduct.name}
                      </h2>
                      <p className="font-display text-xl font-extrabold text-[#111111] tabular-nums">
                        {formatINR(activeHeroProduct.price)}
                      </p>
                    </div>
                  </div>

                  {/* Overlapping Circular Obsidian Bag CTA */}
                  <button
                    type="button"
                    aria-label={`Add ${activeHeroProduct.name} to bag`}
                    onClick={() => addToCart(activeHeroProduct, 1)}
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-[#111111] hover:bg-[#2F3F20] text-white border-4 border-[#324322] shadow-lg flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <FiShoppingBag className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="w-full max-w-sm aspect-[4/3] bg-white/10 rounded-[28px] overflow-hidden flex items-center justify-center">
                  <ProductImage
                    src="/assets/products/hero-banner.svg"
                    alt="BazaarKart Featured Collection"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Switcher Pills */}
              {heroFeatured.length > 0 && (
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {heroFeatured.map((item, idx) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setHeroSpotIndex(idx)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        heroSpotIndex === idx
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'bg-white/15 text-[#E4ECD8] hover:bg-white/25'
                      }`}
                    >
                      <span>{item.brand}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Catalog & Real-Time Trending Showcase */}
        <section className="space-y-6">
          {/* Category Pills Bar (Matches Left Mockup Screen) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] border border-black/8 hover:border-[#111111]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] border border-black/8 hover:border-[#111111]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">
                Trending Catalog
              </h2>
              <p className="text-xs sm:text-sm text-[#666660] mt-1">
                Live storefront rankings updated in real time across verified Indian sellers
              </p>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'trending', label: 'Trend Score', icon: FiTrendingUp },
                  { id: 'sold', label: 'Fastest Selling', icon: FiShoppingBag },
                  { id: 'views', label: 'Most Viewed', icon: FiEye },
                  { id: 'rating', label: 'Top Rated', icon: FiStar }
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPulseTab(tab.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      pulseTab === tab.id
                        ? 'bg-[#3A4D28] text-white'
                        : 'bg-white border border-black/8 text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <Link
                to="/products?sort=trending"
                className="ml-1 px-4 py-2 rounded-full bg-[#EAEAE5] hover:bg-[#111111] text-[#111111] hover:text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>View All</span>
                <FiArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-88 bg-white border border-black/5 rounded-[28px] p-4">
                  <div className="w-full h-44 bg-[#EAEAE5] rounded-[22px] mb-4" />
                  <div className="h-4 bg-[#EAEAE5] rounded-full w-3/4 mx-auto mb-2" />
                  <div className="h-4 bg-[#EAEAE5] rounded-full w-1/2 mx-auto" />
                </div>
              ))}
            </div>
          ) : pulseProducts.length === 0 ? (
            <div className="bg-white border border-black/5 rounded-[28px] p-10 text-center space-y-3">
              <p className="font-display text-base font-bold text-[#111111]">
                No trending drops in {selectedCategory} right now
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Show All Categories
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {pulseProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          {/* Live Activity Strip */}
          <div className="bg-white border border-black/5 rounded-3xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111111] shrink-0">
              <FiActivity className="w-4 h-4 text-[#3A4D28]" />
              <span>Live Store Activity</span>
            </div>

            {recentEvents.length === 0 ? (
              <p className="text-xs text-[#666660]">
                Listening for real-time orders, bag updates, reviews, and stock changes.
              </p>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
                {recentEvents.slice(0, 4).map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => navigate(`/product/${evt.productId}`)}
                    className="px-3 py-1.5 rounded-full bg-[#F4F4F0] hover:bg-[#111111] text-[11px] font-semibold text-[#111111] hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {evt.message}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Best-Selling Essentials */}
        <section className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">
                Best-Selling Essentials
              </h2>
              <p className="text-xs sm:text-sm text-[#666660] mt-1">
                Highest customer ratings &amp; verified purchases across BazaarKart
              </p>
            </div>
            <Link
              to="/products?sort=rating"
              className="px-4 py-2 rounded-full bg-white border border-black/8 hover:border-[#111111] text-[#111111] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Browse All</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {bestSellers.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
