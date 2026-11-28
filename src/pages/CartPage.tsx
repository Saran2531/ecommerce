import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiTrash2, FiTag, FiShoppingBag, FiArrowRight, FiTruck, FiMinus, FiPlus } from 'react-icons/fi';
import { useCart } from '../context/CartContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from '../components/ProductImage.tsx';

interface CartPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const CartPage: React.FC<CartPageProps> = ({ onOpenAuth }) => {
  const navigate = useNavigate();
  const { cart, updateQuantity, removeItem, clearCart, applyCoupon } = useCart();
  const { isAuthenticated } = useAuth();

  const [couponInput, setCouponInput] = useState(cart.couponCode || '');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [applying, setApplying] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    const res = await applyCoupon(couponInput.trim());
    setCouponFeedback({ ok: res.success, msg: res.message });
    setApplying(false);
  };

  if (cart.items.length === 0) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4">
        <div className="max-w-lg mx-auto bg-white border border-black/5 rounded-[32px] p-10 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#111111]">Your shopping bag is empty</h1>
          <p className="text-xs text-[#666660]">
            Browse verified Indian sellers across Electronics, Fashion, Home &amp; Kitchen, and Lifestyle.
          </p>
          <Link
            to="/products"
            className="inline-block px-7 py-3 bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold rounded-full transition-colors"
          >
            Explore Catalog
          </Link>
        </div>
      </div>
    );
  }

  const remainingForFreeDelivery = Math.max(0, cart.freeDeliveryThreshold - cart.subtotal);
  const totalSavings = cart.productDiscount + cart.couponDiscount;

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">
            Shopping Bag ({cart.totalItems} {cart.totalItems === 1 ? 'item' : 'items'})
          </h1>
          <button
            type="button"
            onClick={clearCart}
            className="px-4 py-2 rounded-full bg-white border border-black/8 text-xs font-bold text-red-600 hover:border-red-300 cursor-pointer transition-colors"
          >
            Clear Bag
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white border border-black/5 rounded-3xl px-5 py-3.5 flex items-center gap-3 text-xs">
              <FiTruck className="w-4 h-4 text-[#3A4D28] shrink-0" />
              {remainingForFreeDelivery === 0 ? (
                <span className="text-[#3A4D28] font-bold">
                  Your order qualifies for FREE standard pan-India delivery!
                </span>
              ) : (
                <span className="text-[#575752]">
                  Add <strong className="text-[#111111] tabular-nums">{formatINR(remainingForFreeDelivery)}</strong> more to unlock FREE
                  delivery (otherwise ₹40 delivery charge applies).
                </span>
              )}
            </div>

            <div className="bg-white border border-black/5 rounded-[32px] divide-y divide-black/5 overflow-hidden">
              {cart.items.map((item) => (
                <div key={item.product._id} className="p-5 sm:p-6 flex flex-col sm:flex-row gap-4 justify-between">
                  <div className="flex gap-4">
                    <Link
                      to={`/product/${item.product._id}`}
                      className="w-24 h-24 bg-[#EAEAE5] rounded-2xl p-2 shrink-0 flex items-center justify-center overflow-hidden"
                    >
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-full h-full object-contain"
                      />
                    </Link>

                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-[#666660]">
                        {item.product.brand} · {item.product.category}
                      </p>
                      <Link
                        to={`/product/${item.product._id}`}
                        className="font-display text-sm font-bold text-[#111111] hover:text-[#3A4D28] line-clamp-2"
                      >
                        {item.product.name}
                      </Link>
                      <div className="flex items-baseline gap-2 pt-1">
                        <span className="font-display text-base font-extrabold text-[#111111] tabular-nums">
                          {formatINR(item.product.price)}
                        </span>
                        {item.product.mrp > item.product.price && (
                          <span className="text-xs text-[#8A8A82] line-through tabular-nums">
                            {formatINR(item.product.mrp)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateQuantity(item.product._id, item.quantity - 1)}
                        className="w-8 h-8 rounded-full bg-[#F4F4F0] hover:bg-[#EAEAE5] text-[#111111] flex items-center justify-center cursor-pointer"
                      >
                        <FiMinus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-display text-xs font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= item.product.stock}
                        onClick={() => updateQuantity(item.product._id, item.quantity + 1)}
                        className="w-8 h-8 rounded-full bg-[#F4F4F0] hover:bg-[#EAEAE5] disabled:opacity-40 text-[#111111] flex items-center justify-center cursor-pointer"
                      >
                        <FiPlus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-display text-sm font-extrabold text-[#111111] tabular-nums">
                        {formatINR(item.product.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.product._id)}
                        aria-label={`Remove ${item.product.name}`}
                        className="text-xs text-[#666660] hover:text-red-600 flex items-center gap-1 cursor-pointer"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Price Details & Coupons */}
          <aside className="lg:col-span-4 space-y-4 sticky top-22">
            <div className="bg-white border border-black/5 rounded-[32px] p-6 space-y-5">
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#666660] border-b border-black/5 pb-3">
                Price Details
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#575752]">
                  <span>Price ({cart.totalItems} items MRP)</span>
                  <span className="tabular-nums font-medium">{formatINR(cart.mrpTotal)}</span>
                </div>
                {cart.productDiscount > 0 && (
                  <div className="flex justify-between text-[#3A4D28] font-medium">
                    <span>Catalog Discount</span>
                    <span className="tabular-nums">-{formatINR(cart.productDiscount)}</span>
                  </div>
                )}
                {cart.couponDiscount > 0 && (
                  <div className="flex justify-between text-[#3A4D28] font-medium">
                    <span>Coupon ({cart.couponCode})</span>
                    <span className="tabular-nums">-{formatINR(cart.couponDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#575752]">
                  <span>Delivery Charges</span>
                  <span className={`tabular-nums ${cart.shippingCharge === 0 ? 'text-[#3A4D28] font-bold' : ''}`}>
                    {cart.shippingCharge === 0 ? 'FREE' : formatINR(cart.shippingCharge)}
                  </span>
                </div>

                <div className="border-t border-dashed border-black/10 pt-3 flex justify-between font-display text-lg font-extrabold text-[#111111]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(cart.totalAmount)}</span>
                </div>

                {totalSavings > 0 && (
                  <p className="text-xs font-bold text-[#3A4D28] pt-1">
                    You will save {formatINR(totalSavings)} on this order
                  </p>
                )}
              </div>

              {/* Coupon Form */}
              <form onSubmit={handleApplyCoupon} className="pt-3 border-t border-black/5 space-y-2.5">
                <label className="text-xs font-bold text-[#111111] flex items-center gap-1.5">
                  <FiTag className="w-3.5 h-3.5 text-[#3A4D28]" />
                  <span>Apply Marketplace Coupon</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full uppercase font-mono outline-none focus:border-[#111111]"
                  />
                  <button
                    type="submit"
                    disabled={applying}
                    className="px-4 py-2 bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold rounded-full cursor-pointer transition-colors"
                  >
                    {applying ? '...' : 'Apply'}
                  </button>
                </div>
                {couponFeedback && (
                  <p className={`text-xs font-semibold ${couponFeedback.ok ? 'text-[#3A4D28]' : 'text-red-600'}`}>
                    {couponFeedback.msg}
                  </p>
                )}
              </form>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    onOpenAuth('login');
                  } else {
                    navigate('/checkout');
                  }
                }}
                className="w-full py-3.5 bg-[#111111] hover:bg-[#27351B] text-white text-sm font-bold rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>{isAuthenticated ? 'Proceed to Checkout' : 'Sign In to Checkout'}</span>
                <FiArrowRight className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
