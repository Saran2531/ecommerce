import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiMapPin, FiPlus, FiCreditCard, FiTruck, FiShield } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { addressService, orderService } from '../services/api.ts';
import { Address, Order } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      name: string;
      description: string;
      order_id: string;
      prefill?: { name?: string; email?: string; contact?: string };
      theme?: { color?: string };
      handler: (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => void;
      modal?: { ondismiss?: () => void };
    }) => {
      open: () => void;
      on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpaySdk(): Promise<boolean> {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpaySdk = 'true';
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CheckoutPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOrderComplete: (order: Order) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ onOpenAuth, onOrderComplete }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user, refreshNotifications } = useAuth();
  const { cart, refreshCartAndWishlist } = useCart();
  const { showToast } = useToast();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showAddAddress, setShowAddAddress] = useState(false);

  const [newAddress, setNewAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    label: 'Home' as 'Home' | 'Work' | 'Other',
    isDefault: true
  });

  const [paymentMethod, setPaymentMethod] = useState<'Razorpay' | 'COD'>('Razorpay');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    addressService
      .getAddresses()
      .then((res) => {
        if (res.success && res.addresses.length > 0) {
          setAddresses(res.addresses);
          const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
          setSelectedAddressId(def._id);
        } else {
          setShowAddAddress(true);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 text-center space-y-4">
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Sign in to complete checkout</h1>
          <p className="text-xs text-[#666660]">
            Select a saved Indian delivery address and verify payment securely.
          </p>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 text-center space-y-4">
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Your shopping bag is empty</h1>
          <Link to="/products" className="inline-block px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addressService.createAddress(newAddress);
      if (res.success) {
        setAddresses((prev) => [res.address, ...prev]);
        setSelectedAddressId(res.address._id);
        setShowAddAddress(false);
        showToast('Delivery address saved.', 'success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not save address.', 'error');
    }
  };

  const activeAddress = addresses.find((a) => a._id === selectedAddressId);

  const finalizeOrder = async (razorpayPayload?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    if (!activeAddress) return;
    setPlacing(true);
    try {
      const items = cart.items.map((i) => ({ product: i.product._id, quantity: i.quantity }));
      const res = await orderService.placeOrder({
        items,
        shippingAddress: {
          fullName: activeAddress.fullName,
          phone: activeAddress.phone,
          addressLine1: activeAddress.addressLine1,
          addressLine2: activeAddress.addressLine2,
          city: activeAddress.city,
          state: activeAddress.state,
          pincode: activeAddress.pincode,
          label: activeAddress.label
        },
        paymentMethod,
        couponCode: cart.couponCode,
        ...razorpayPayload
      });

      if (res.success) {
        await Promise.all([refreshCartAndWishlist(), refreshNotifications()]);
        onOrderComplete(res.order);
        navigate('/order-success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Order placement failed.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  const handlePlaceOrderClick = async () => {
    if (!activeAddress) {
      showToast('Please select or add an Indian delivery address first.', 'error');
      return;
    }

    if (paymentMethod === 'COD') {
      await finalizeOrder();
      return;
    }

    setPlacing(true);
    try {
      const items = cart.items.map((i) => ({ product: i.product._id, quantity: i.quantity }));
      const rzp = await orderService.createRazorpayOrder(items, cart.couponCode);
      if (!rzp.success) {
        setPlacing(false);
        return;
      }

      const sdkLoaded = await loadRazorpaySdk();
      if (!sdkLoaded || !window.Razorpay) {
        showToast('Could not load Razorpay Checkout. Please check your connection or use Cash on Delivery.', 'error');
        setPlacing(false);
        return;
      }

      const checkout = new window.Razorpay({
        key: rzp.keyId,
        amount: rzp.amountPaise,
        currency: 'INR',
        name: 'BazaarKart',
        description: 'Marketplace Order Payment',
        order_id: rzp.razorpayOrderId,
        prefill: {
          name: user?.name || activeAddress.fullName,
          email: user?.email || '',
          contact: activeAddress.phone
        },
        theme: { color: '#111111' },
        handler: (response) => {
          void finalizeOrder({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature
          });
        },
        modal: {
          ondismiss: () => {
            setPlacing(false);
          }
        }
      });

      checkout.on('payment.failed', (resp) => {
        showToast(resp.error?.description || 'Razorpay payment failed.', 'error');
        setPlacing(false);
      });

      checkout.open();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Unable to initiate Razorpay checkout.', 'error');
      setPlacing(false);
    }
  };

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111] mb-6">Secure Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Address + Payment */}
          <div className="lg:col-span-8 space-y-5">
            {/* 1. Delivery Address */}
            <section className="bg-white border border-black/5 rounded-[32px] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-black/5 pb-3">
                <div className="flex items-center gap-2">
                  <FiMapPin className="w-4 h-4 text-[#3A4D28]" />
                  <h2 className="font-display text-sm font-bold text-[#111111]">1. Delivery Address</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAddress(!showAddAddress)}
                  className="text-xs font-bold text-[#3A4D28] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FiPlus className="w-3.5 h-3.5" />
                  <span>{showAddAddress ? 'Cancel' : 'Add New Address'}</span>
                </button>
              </div>

              {addresses.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {addresses.map((addr) => (
                    <label
                      key={addr._id}
                      className={`p-4 border rounded-2xl cursor-pointer transition-colors block ${
                        selectedAddressId === addr._id
                          ? 'border-[#111111] bg-[#F4F4F0]'
                          : 'border-black/8 hover:border-black/25'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="deliveryAddress"
                          checked={selectedAddressId === addr._id}
                          onChange={() => setSelectedAddressId(addr._id)}
                          className="mt-1 accent-[#111111]"
                        />
                        <div className="text-xs space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#111111]">{addr.fullName}</span>
                            <span className="px-2 py-0.5 bg-[#EAEAE5] text-[#111111] rounded-full text-[10px] font-bold uppercase">
                              {addr.label}
                            </span>
                          </div>
                          <p className="text-[#575752] leading-relaxed">
                            {addr.addressLine1}
                            {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}, {addr.city}, {addr.state} -{' '}
                            <strong className="tabular-nums text-[#111111]">{addr.pincode}</strong>
                          </p>
                          <p className="text-[#111111] font-medium tabular-nums">Phone: {addr.phone}</p>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {showAddAddress && (
                <form onSubmit={handleSaveAddress} className="pt-3 border-t border-black/5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={newAddress.fullName}
                      onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                      className="px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="10-digit Mobile Number (+91)"
                      value={newAddress.phone}
                      onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                      className="px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="House / Flat No., Building, Street"
                    value={newAddress.addressLine1}
                    onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })}
                    className="w-full px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      className="px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="State (e.g. Karnataka)"
                      value={newAddress.state}
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                      className="px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                    <input
                      type="text"
                      required
                      pattern="\d{6}"
                      title="Enter valid 6-digit Indian PIN code"
                      placeholder="6-digit PIN Code"
                      value={newAddress.pincode}
                      onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                      className="px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-3 text-xs">
                      {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                        <label key={lbl} className="flex items-center gap-1 cursor-pointer font-medium">
                          <input
                            type="radio"
                            name="addrLabel"
                            checked={newAddress.label === lbl}
                            onChange={() => setNewAddress({ ...newAddress, label: lbl })}
                            className="accent-[#111111]"
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
                    >
                      Save Address
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* 2. Payment Method */}
            <section className="bg-white border border-black/5 rounded-[32px] p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-black/5 pb-3">
                <FiCreditCard className="w-4 h-4 text-[#3A4D28]" />
                <h2 className="font-display text-sm font-bold text-[#111111]">2. Payment Option</h2>
              </div>

              <div className="space-y-3">
                <label
                  className={`p-4 border rounded-2xl flex items-start gap-3 cursor-pointer transition-colors ${
                    paymentMethod === 'Razorpay' ? 'border-[#111111] bg-[#F4F4F0]' : 'border-black/8'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'Razorpay'}
                    onChange={() => setPaymentMethod('Razorpay')}
                    className="mt-1 accent-[#111111]"
                  />
                  <div className="text-xs space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#111111] text-sm">Razorpay (UPI / Cards / NetBanking)</span>
                    </div>
                    <p className="text-[#575752]">
                      Creates a server-side INR order and verifies payment using HMAC-SHA256 cryptographic signature.
                    </p>
                  </div>
                </label>

                <label
                  className={`p-4 border rounded-2xl flex items-start gap-3 cursor-pointer transition-colors ${
                    paymentMethod === 'COD' ? 'border-[#111111] bg-[#F4F4F0]' : 'border-black/8'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1 accent-[#111111]"
                  />
                  <div className="text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <FiTruck className="w-4 h-4 text-[#3A4D28]" />
                      <span className="font-bold text-[#111111] text-sm">Cash on Delivery (COD)</span>
                    </div>
                    <p className="text-[#575752]">
                      Pay in cash or UPI directly to the BazaarKart delivery partner at your doorstep.
                    </p>
                  </div>
                </label>
              </div>
            </section>
          </div>

          {/* Right Column: Order Summary */}
          <aside className="lg:col-span-4 bg-white border border-black/5 rounded-[32px] p-6 space-y-4 sticky top-22">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#666660] border-b border-black/5 pb-3">
              Order Summary
            </h2>

            <div className="space-y-2.5 max-h-56 overflow-y-auto divide-y divide-black/5 text-xs">
              {cart.items.map((item) => (
                <div key={item.product._id} className="pt-2 first:pt-0 flex justify-between gap-2">
                  <span className="text-[#575752] line-clamp-1">
                    {item.quantity} × {item.product.name}
                  </span>
                  <span className="font-bold text-[#111111] tabular-nums shrink-0">
                    {formatINR(item.product.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-black/5 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-[#575752]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(cart.subtotal)}</span>
              </div>
              {cart.couponDiscount > 0 && (
                <div className="flex justify-between text-[#3A4D28] font-semibold">
                  <span>Coupon ({cart.couponCode})</span>
                  <span className="tabular-nums">-{formatINR(cart.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#575752]">
                <span>Delivery Charges</span>
                <span className="tabular-nums">{cart.shippingCharge === 0 ? 'FREE' : formatINR(cart.shippingCharge)}</span>
              </div>
              <div className="border-t border-dashed border-black/10 pt-2.5 flex justify-between font-display text-lg font-extrabold text-[#111111]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cart.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={placing}
              onClick={handlePlaceOrderClick}
              className="w-full py-3.5 bg-[#111111] hover:bg-[#27351B] disabled:opacity-50 text-white text-sm font-bold rounded-full cursor-pointer transition-colors"
            >
              {placing
                ? 'Processing...'
                : paymentMethod === 'Razorpay'
                ? `Pay ${formatINR(cart.totalAmount)}`
                : `Confirm COD Order (${formatINR(cart.totalAmount)})`}
            </button>

            <div className="flex items-center gap-2 text-[11px] text-[#666660] pt-1">
              <FiShield className="w-3.5 h-3.5 text-[#3A4D28] shrink-0" />
              <span>Totals &amp; stock are verified server-side before confirming order.</span>
            </div>
          </aside>
        </div>
      </div>

    </div>
  );
};
