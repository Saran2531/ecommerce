import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiHeart, FiShoppingBag, FiStar, FiMaximize2 } from 'react-icons/fi';
import { Product } from '../types/index.ts';
import { useCart } from '../context/CartContext.tsx';
import { useQuickView } from '../context/QuickViewContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { formatINR, calcDiscountPercent } from '../utils/currency.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const { openQuickView } = useQuickView();
  const { mergeLiveProduct } = useRealtime();

  const liveProduct = mergeLiveProduct(product);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const images = liveProduct.images.length > 0 ? liveProduct.images : ['/assets/products/smartphone.svg'];
  const currentSrc = images[activeImgIdx] || images[0];
  const isSvg = currentSrc.endsWith('.svg');
  const hasAlternateAngle = images.length > 1;
  const isWishlisted = wishlistIds.includes(liveProduct._id);
  const discount = calcDiscountPercent(liveProduct.mrp, liveProduct.price);
  const outOfStock = liveProduct.stock <= 0;

  const activeViewers = liveProduct.activeViewers ?? 0;

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    setTilt({
      rx: (0.5 - y) * 5,
      ry: (x - 0.5) * 5
    });

    if (hasAlternateAngle) {
      setActiveImgIdx(x > 0.65 ? 1 : 0);
    }
  };

  const handleStageMouseLeave = () => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0 });
    setActiveImgIdx(0);
  };

  return (
    <article
      onClick={() => navigate(`/product/${liveProduct._id}`)}
      className="group bg-[#EAEAE5]/75 hover:bg-white border border-black/5 rounded-[28px] p-3 pb-4 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(17,17,17,0.22)] transition-all duration-200 cursor-pointer"
    >
      {/* Studio Image Stage */}
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
        className={`relative aspect-[4/3] rounded-[22px] overflow-hidden ${
          isSvg ? 'bg-[#F4F4F0] p-5' : 'bg-[#EAEAE5]'
        }`}
      >
        <div
          style={{
            transform: isHovered
              ? `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.04)`
              : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)'
          }}
          className="w-full h-full transition-transform duration-300 ease-out will-change-transform flex items-center justify-center"
        >
          <ProductImage
            src={currentSrc}
            alt={liveProduct.name}
            className={
              isSvg
                ? 'w-full h-full object-contain drop-shadow-[0_12px_18px_rgba(17,17,17,0.12)]'
                : 'w-full h-full object-cover'
            }
          />
        </div>

        {/* Signature Obsidian Discount Badge (Top-Right, max 1 accent tag) */}
        {discount > 0 && (
          <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-bold tabular-nums shadow-xs">
            -{discount}%
          </span>
        )}

        {/* Quick View Inspect Button (Top-Left, revealed on hover/focus) */}
        <button
          type="button"
          aria-label={`Quick view ${liveProduct.name}`}
          onClick={(e) => {
            e.stopPropagation();
            openQuickView(liveProduct);
          }}
          className="absolute top-2.5 left-2.5 w-9 h-9 rounded-full bg-white/95 hover:bg-[#111111] text-[#111111] hover:text-white border border-black/8 shadow-xs flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-150 cursor-pointer"
        >
          <FiMaximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Multi-Angle Indicator Dots */}
        {hasAlternateAngle && (
          <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5 bg-white/85 backdrop-blur-xs px-2 py-1 rounded-full border border-black/5">
            {images.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Preview angle ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIdx(idx);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  activeImgIdx === idx ? 'w-4 bg-[#111111]' : 'w-1.5 bg-black/20 hover:bg-black/40'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Metadata (Clean Centered Editorial Typography) */}
      <div className="px-2 pt-3.5 flex-1 flex flex-col justify-between gap-3 text-center">
        <div className="space-y-1">
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#666660] font-medium">
            <span className="truncate">{liveProduct.brand}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-0.5 text-[#111111] font-semibold tabular-nums">
              <FiStar className="w-3 h-3 fill-[#111111]" />
              {liveProduct.rating.toFixed(1)}
            </span>
            {activeViewers > 0 && (
              <>
                <span>·</span>
                <span className="text-[#3A4D28] font-semibold tabular-nums">{activeViewers} viewing</span>
              </>
            )}
          </div>

          <h3 className="font-display text-sm font-bold text-[#111111] leading-snug line-clamp-1 group-hover:text-[#3A4D28] transition-colors">
            {liveProduct.name}
          </h3>

          <div className="flex items-baseline justify-center gap-2 pt-0.5">
            <span className="font-display text-lg font-extrabold text-[#111111] tabular-nums">
              {formatINR(liveProduct.price)}
            </span>
            {liveProduct.mrp > liveProduct.price && (
              <span className="text-xs text-[#8A8A82] line-through tabular-nums">
                {formatINR(liveProduct.mrp)}
              </span>
            )}
          </div>
        </div>

        {/* Signature Tactile Action Row: Bag Pill + Circular Wishlist Heart */}
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={outOfStock}
            onClick={(e) => {
              e.stopPropagation();
              addToCart(liveProduct, 1);
            }}
            className="flex-1 h-11 px-4 rounded-full bg-[#111111] hover:bg-[#27351B] disabled:bg-black/10 disabled:text-black/35 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <FiShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
          </button>

          <button
            type="button"
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(liveProduct);
            }}
            className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-[#111111] border-[#111111] text-white'
                : 'bg-white border-black/8 text-[#111111] hover:border-[#111111]'
            }`}
          >
            <FiHeart className={`w-4 h-4 ${isWishlisted ? 'fill-white' : ''}`} />
          </button>
        </div>
      </div>
    </article>
  );
};
