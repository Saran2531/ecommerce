import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiX, FiShoppingBag, FiArrowRight, FiStar, FiHeart, FiZoomIn, FiTrendingUp, FiEye } from 'react-icons/fi';
import { Product } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { formatINR, calcDiscountPercent } from '../utils/currency.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

type StudioSurface = 'light' | 'stone' | 'slate';

const SURFACE_CLASSES: Record<StudioSurface, string> = {
  light: 'bg-[#EAEAE5]',
  stone: 'bg-[#E6DFD1]',
  slate: 'bg-[#1D2418]'
};

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({ product, onClose }) => {
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const { watchProduct, unwatchProduct, mergeLiveProduct } = useRealtime();

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [surface, setSurface] = useState<StudioSurface>('light');
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setSelectedIdx(0);
    setSurface('light');
    setZoomed(false);
    if (!product) return;
    watchProduct(product._id);
    return () => {
      unwatchProduct(product._id);
    };
  }, [product, watchProduct, unwatchProduct]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const liveProduct = mergeLiveProduct(product);
  const images = liveProduct.images.length > 0 ? liveProduct.images : ['/assets/products/smartphone.svg'];
  const currentSrc = images[selectedIdx] || images[0];
  const isSvg = currentSrc.endsWith('.svg');
  const discount = calcDiscountPercent(liveProduct.mrp, liveProduct.price);
  const isWishlisted = wishlistIds.includes(liveProduct._id);
  const outOfStock = liveProduct.stock <= 0;
  const topSpecs = Object.entries(liveProduct.specifications || {}).slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-black/65 backdrop-blur-xs" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view: ${liveProduct.name}`}
        className="relative z-10 w-full max-w-3xl bg-white border border-black/10 rounded-[32px] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#F4F4F0] hover:bg-[#111111] hover:text-white text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
        >
          <FiX className="w-4 h-4" />
        </button>

        {/* Left: Studio Image Stage */}
        <div className="md:col-span-6 p-5 bg-[#F4F4F0] border-b md:border-b-0 md:border-r border-black/5 flex flex-col justify-between gap-4">
          <div
            onClick={() => setZoomed((z) => !z)}
            className={`relative aspect-square rounded-[24px] border border-black/5 overflow-hidden flex items-center justify-center cursor-zoom-in transition-colors duration-200 ${
              isSvg ? `${SURFACE_CLASSES[surface]} p-6` : 'bg-[#EAEAE5]'
            }`}
          >
            <div
              className={`w-full h-full flex items-center justify-center transition-transform duration-300 ${
                zoomed ? 'scale-145 cursor-zoom-out' : 'scale-100'
              }`}
            >
              <ProductImage
                src={currentSrc}
                alt={liveProduct.name}
                className={
                  isSvg
                    ? 'w-full h-full object-contain drop-shadow-[0_14px_18px_rgba(17,17,17,0.16)]'
                    : 'w-full h-full object-cover'
                }
              />
            </div>

            {discount > 0 && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-bold tabular-nums">
                -{discount}%
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomed((z) => !z);
              }}
              aria-label="Toggle zoom"
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-white/95 border border-black/8 text-[11px] font-semibold text-[#111111] flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <FiZoomIn className="w-3.5 h-3.5 text-[#3A4D28]" />
              <span>{zoomed ? '1x' : 'Zoom'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    setZoomed(false);
                  }}
                  className={`w-12 h-12 rounded-2xl border bg-white cursor-pointer overflow-hidden transition-all ${
                    img.endsWith('.svg') ? 'p-1' : ''
                  } ${
                    selectedIdx === idx
                      ? 'border-[#111111] ring-1 ring-[#111111]'
                      : 'border-black/10 opacity-75 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={img}
                    alt={`${liveProduct.name} view ${idx + 1}`}
                    className={`w-full h-full ${img.endsWith('.svg') ? 'object-contain' : 'object-cover'}`}
                  />
                </button>
              ))}
            </div>

            {isSvg && (
              <div className="flex items-center gap-1.5 p-1 bg-white border border-black/8 rounded-full">
                {(
                  [
                    ['light', '#EAEAE5', 'Light studio'],
                    ['stone', '#D9CBB3', 'Warm stone'],
                    ['slate', '#26341B', 'Dark forest']
                  ] as const
                ).map(([key, hex, title]) => (
                  <button
                    key={key}
                    type="button"
                    title={title}
                    aria-label={title}
                    onClick={() => setSurface(key)}
                    style={{ backgroundColor: hex }}
                    className={`w-5 h-5 rounded-full cursor-pointer ${
                      surface === key ? 'ring-2 ring-offset-1 ring-[#111111]' : 'opacity-75'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Details & Purchase */}
        <div className="md:col-span-6 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3 pr-6">
            <p className="text-xs font-semibold text-[#666660]">
              {liveProduct.brand} · {liveProduct.category}
            </p>
            <h2 className="font-display text-xl font-extrabold text-[#111111] leading-snug">{liveProduct.name}</h2>

            <div className="flex items-center flex-wrap gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3A4D28] text-white font-bold tabular-nums">
                {liveProduct.rating.toFixed(1)}
                <FiStar className="w-3 h-3 fill-white" />
              </span>
              <span className="text-[#666660] tabular-nums">
                {liveProduct.numReviews.toLocaleString('en-IN')} reviews
              </span>
              <span className="text-black/20">·</span>
              <span className={outOfStock ? 'text-red-600 font-semibold' : 'text-[#3A4D28] font-semibold tabular-nums'}>
                {outOfStock ? 'Out of Stock' : `${liveProduct.stock} in stock`}
              </span>
            </div>

            <div className="flex items-center gap-4 text-[11px] font-medium text-[#575752]">
              {(liveProduct.activeViewers ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 text-[#3A4D28] font-semibold tabular-nums">
                  <FiEye className="w-3.5 h-3.5" />
                  {liveProduct.activeViewers} viewing now
                </span>
              )}
              {(liveProduct.unitsSoldToday ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 text-[#111111] font-semibold tabular-nums">
                  <FiTrendingUp className="w-3.5 h-3.5" />
                  {liveProduct.unitsSoldToday} sold today
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2.5 pt-1">
              <span className="font-display text-2xl font-extrabold text-[#111111] tabular-nums">
                {formatINR(liveProduct.price)}
              </span>
              {liveProduct.mrp > liveProduct.price && (
                <span className="text-sm text-[#8A8A82] line-through tabular-nums">
                  {formatINR(liveProduct.mrp)}
                </span>
              )}
            </div>

            <p className="text-xs text-[#575752] leading-relaxed line-clamp-3">{liveProduct.description}</p>

            {topSpecs.length > 0 && (
              <div className="pt-2 border-t border-black/5 space-y-1.5 text-xs">
                {topSpecs.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <span className="text-[#666660]">{k}</span>
                    <span className="font-semibold text-[#111111] text-right">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-black/5">
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={outOfStock}
                onClick={async () => {
                  const ok = await addToCart(liveProduct, 1);
                  if (ok) onClose();
                }}
                className="flex-1 py-3 px-4 bg-[#111111] hover:bg-[#27351B] disabled:bg-black/15 text-white text-xs font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FiShoppingBag className="w-3.5 h-3.5" />
                <span>Add to Bag</span>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(liveProduct)}
                aria-label="Toggle wishlist"
                className={`w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  isWishlisted
                    ? 'bg-[#111111] border-[#111111] text-white'
                    : 'bg-white border-black/10 text-[#111111] hover:border-[#111111]'
                }`}
              >
                <FiHeart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/product/${liveProduct._id}`);
              }}
              className="w-full py-2.5 border border-black/10 hover:border-[#111111] text-[#111111] text-xs font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>View Full Details &amp; Gallery</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
