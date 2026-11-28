import React from 'react';
import { Link } from 'react-router-dom';
import { FiHeart, FiShoppingBag, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { useRealtime } from '../context/RealtimeContext.tsx';
import { formatINR, calcDiscountPercent } from '../utils/currency.ts';
import { ProductImage } from '../components/ProductImage.tsx';

interface WishlistPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({ onOpenAuth }) => {
  const { isAuthenticated } = useAuth();
  const { wishlistProducts, addToCart, toggleWishlist } = useCart();
  const { mergeLiveProduct } = useRealtime();

  if (!isAuthenticated) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiHeart className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Sign in to view your Wishlist</h1>
          <p className="text-xs text-[#666660]">Save products you love and move them to your bag anytime.</p>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">
            My Wishlist ({wishlistProducts.length})
          </h1>
          <Link
            to="/products"
            className="px-4 py-2 rounded-full bg-white border border-black/8 text-xs font-bold text-[#111111] hover:border-[#111111]"
          >
            Explore Catalog
          </Link>
        </div>

        {wishlistProducts.length === 0 ? (
          <div className="bg-white border border-black/5 rounded-[32px] p-12 text-center space-y-3">
            <h2 className="font-display text-base font-bold text-[#111111]">Your wishlist is empty</h2>
            <p className="text-xs text-[#666660]">Tap the heart button on any product card to save it here.</p>
            <Link
              to="/products"
              className="inline-block px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {wishlistProducts.map((rawProduct) => {
              const product = mergeLiveProduct(rawProduct);
              const imgSrc = product.images[0] || '/assets/products/smartphone.svg';
              const isSvg = imgSrc.endsWith('.svg');
              const discount = calcDiscountPercent(product.mrp, product.price);
              return (
                <div
                  key={product._id}
                  className="bg-[#EAEAE5]/75 hover:bg-white border border-black/5 rounded-[28px] p-3 pb-4 flex flex-col justify-between transition-all"
                >
                  <Link
                    to={`/product/${product._id}`}
                    className={`relative block aspect-[4/3] rounded-[22px] overflow-hidden ${
                      isSvg ? 'bg-[#F4F4F0] p-4' : 'bg-[#EAEAE5]'
                    }`}
                  >
                    <ProductImage
                      src={imgSrc}
                      alt={product.name}
                      className={`w-full h-full ${isSvg ? 'object-contain' : 'object-cover'}`}
                    />
                    {discount > 0 && (
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-bold tabular-nums">
                        -{discount}%
                      </span>
                    )}
                  </Link>
                  <div className="px-2 pt-3 space-y-3 flex-1 flex flex-col justify-between text-center">
                    <div>
                      <p className="text-[11px] text-[#666660] font-medium">{product.brand}</p>
                      <Link
                        to={`/product/${product._id}`}
                        className="font-display text-sm font-bold text-[#111111] hover:text-[#3A4D28] line-clamp-1 mt-0.5 block"
                      >
                        {product.name}
                      </Link>
                      <div className="flex items-baseline justify-center gap-2 mt-1.5">
                        <span className="font-display text-lg font-extrabold text-[#111111] tabular-nums">
                          {formatINR(product.price)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product, 1)}
                        className="flex-1 h-11 bg-[#111111] hover:bg-[#27351B] disabled:bg-black/15 text-white text-xs font-bold rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <FiShoppingBag className="w-3.5 h-3.5" />
                        <span>Move to Bag</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product)}
                        aria-label="Remove from wishlist"
                        className="w-11 h-11 rounded-full bg-white border border-black/10 text-[#111111] hover:text-red-600 flex items-center justify-center cursor-pointer"
                      >
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
