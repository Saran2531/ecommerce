import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPackage, FiCheck, FiXCircle, FiRotateCcw, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { orderService } from '../services/api.ts';
import { Order, OrderLifecycleStatus } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from '../components/ProductImage.tsx';

interface OrdersPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

const LIFECYCLE_STEPS: OrderLifecycleStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered'
];

export const OrdersPage: React.FC<OrdersPageProps> = ({ onOpenAuth }) => {
  const { isAuthenticated, refreshNotifications } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await orderService.getMyOrders();
      if (res.success) setOrders(res.orders);
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadOrders();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const handleCancelOrder = async (orderId: string) => {
    setSubmitting(true);
    try {
      const res = await orderService.cancelOrder(orderId);
      if (res.success) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
        setConfirmCancelId(null);
        await refreshNotifications();
        showToast('Order cancelled and stock restored.', 'info');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not cancel order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalOrder) return;
    setSubmitting(true);
    try {
      const res = await orderService.requestReturn(returnModalOrder._id, returnReason);
      if (res.success) {
        setOrders((prev) => prev.map((o) => (o._id === returnModalOrder._id ? res.order : o)));
        setReturnModalOrder(null);
        setReturnReason('');
        await refreshNotifications();
        showToast('Return & refund request submitted.', 'success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not submit return request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiPackage className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Sign in to view your orders</h1>
          <p className="text-xs text-[#666660]">Track live shipments, download invoices, or manage returns.</p>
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">My Orders ({orders.length})</h1>
          <Link
            to="/products"
            className="px-4 py-2 rounded-full bg-white border border-black/8 text-xs font-bold text-[#111111] hover:border-[#111111]"
          >
            Continue Shopping
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
            Loading order history...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-black/5 rounded-[32px] p-12 text-center space-y-3">
            <h2 className="font-display text-base font-bold text-[#111111]">No orders placed yet</h2>
            <p className="text-xs text-[#666660]">Explore smartphones, electronics, home appliances, and fashion.</p>
            <Link
              to="/products"
              className="inline-block px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const stepIdx = LIFECYCLE_STEPS.indexOf(order.orderStatus);
              const isCancelledOrReturned = ['Cancelled', 'Return Requested', 'Returned'].includes(order.orderStatus);
              const canCancel = !['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Return Requested', 'Returned'].includes(
                order.orderStatus
              );
              const canReturn = order.orderStatus === 'Delivered';
              const isExpanded = expandedId === order._id;

              return (
                <article key={order._id} className="bg-white border border-black/5 rounded-[28px] overflow-hidden">
                  {/* Header */}
                  <div className="px-6 py-4 bg-[#EAEAE5]/55 border-b border-black/5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <span className="text-[#666660]">Order ID: </span>
                        <strong className="font-mono text-[#111111]">{order._id}</strong>
                      </div>
                      <span className="text-black/20">·</span>
                      <span className="text-[#575752]">
                        Placed {new Date(order.createdAt).toLocaleDateString('en-IN')}
                      </span>
                      <span className="text-black/20">·</span>
                      <span className="text-[#111111] font-medium">
                        {order.paymentMethod} ({order.paymentStatus})
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`px-3 py-1 rounded-full font-bold text-[11px] ${
                          order.orderStatus === 'Delivered'
                            ? 'bg-[#3A4D28] text-white'
                            : order.orderStatus === 'Cancelled'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-[#111111] text-white'
                        }`}
                      >
                        {order.orderStatus}
                      </span>
                      <span className="font-display text-sm font-extrabold text-[#111111] tabular-nums">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="p-6 space-y-5">
                    <div className="divide-y divide-black/5">
                      {order.orderItems.map((item, idx) => (
                        <div key={idx} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs">
                          <div className="flex items-center gap-3">
                            <ProductImage
                              src={item.image}
                              alt={item.name}
                              className="w-12 h-12 object-contain bg-[#EAEAE5] rounded-xl p-1 shrink-0"
                            />
                            <div>
                              <Link
                                to={`/product/${item.product}`}
                                className="font-bold text-[#111111] hover:text-[#3A4D28]"
                              >
                                {item.name}
                              </Link>
                              <p className="text-[#666660] tabular-nums mt-0.5">
                                Qty: {item.quantity} × {formatINR(item.price)}
                              </p>
                            </div>
                          </div>
                          <span className="font-display font-bold text-[#111111] tabular-nums shrink-0">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* 7-Stage Lifecycle Tracker */}
                    {!isCancelledOrReturned && (
                      <div className="pt-4 border-t border-black/5 overflow-x-auto">
                        <div className="grid grid-cols-7 min-w-[600px] gap-1">
                          {LIFECYCLE_STEPS.map((stage, idx) => {
                            const done = stepIdx >= idx;
                            return (
                              <div key={stage} className="flex flex-col items-center text-center relative">
                                <div
                                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border ${
                                    done
                                      ? 'bg-[#3A4D28] border-[#3A4D28] text-white'
                                      : 'bg-white border-black/15 text-[#8A8A82]'
                                  }`}
                                >
                                  {done ? <FiCheck className="w-3.5 h-3.5" /> : idx + 1}
                                </div>
                                <span
                                  className={`text-[10px] mt-1.5 leading-tight ${
                                    done ? 'font-bold text-[#111111]' : 'text-[#8A8A82]'
                                  }`}
                                >
                                  {stage}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-black/5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : order._id)}
                        className="font-bold text-[#3A4D28] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {isExpanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
                        <span>{isExpanded ? 'Hide Tracking & Address' : 'View Tracking History & Address'}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {order.refundStatus !== 'None' && (
                          <span className="px-3 py-1 bg-[#F4F4F0] text-[#111111] rounded-full font-bold">
                            Refund: {order.refundStatus}
                          </span>
                        )}

                        {canCancel && confirmCancelId !== order._id && (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(order._id)}
                            className="px-3.5 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-full font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <FiXCircle className="w-3.5 h-3.5" />
                            <span>Cancel Order</span>
                          </button>
                        )}

                        {confirmCancelId === order._id && (
                          <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1 rounded-full">
                            <span className="text-red-700 font-semibold">Confirm cancel?</span>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleCancelOrder(order._id)}
                              className="px-2.5 py-0.5 bg-red-600 text-white rounded-full font-bold cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-2.5 py-0.5 bg-white border border-black/10 rounded-full font-semibold cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        )}

                        {canReturn && (
                          <button
                            type="button"
                            onClick={() => setReturnModalOrder(order)}
                            className="px-3.5 py-1.5 border border-black/10 text-[#111111] hover:bg-[#F4F4F0] rounded-full font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <FiRotateCcw className="w-3.5 h-3.5" />
                            <span>Request Return</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expanded Tracking & Address */}
                    {isExpanded && (
                      <div className="pt-4 border-t border-black/5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-4 bg-[#F4F4F0] rounded-2xl space-y-1">
                          <p className="font-bold text-[#111111]">Delivery Address</p>
                          <p className="text-[#111111] font-semibold">{order.shippingAddress.fullName}</p>
                          <p className="text-[#575752]">
                            {order.shippingAddress.addressLine1}, {order.shippingAddress.city},{' '}
                            {order.shippingAddress.state} - {order.shippingAddress.pincode}
                          </p>
                          <p className="text-[#575752] tabular-nums">Phone: {order.shippingAddress.phone}</p>
                          {order.deliveryPartnerName && (
                            <p className="text-[#3A4D28] font-bold pt-1">
                              Delivery Partner: {order.deliveryPartnerName}
                            </p>
                          )}
                        </div>

                        <div className="p-4 bg-[#F4F4F0] rounded-2xl space-y-2">
                          <p className="font-bold text-[#111111]">Tracking Timeline</p>
                          <div className="space-y-2">
                            {order.trackingHistory.map((ev, i) => (
                              <div key={i} className="flex justify-between gap-3 text-[11px]">
                                <div>
                                  <span className="font-bold text-[#111111]">{ev.status}</span>
                                  <p className="text-[#575752]">{ev.note}</p>
                                </div>
                                <span className="text-[#8A8A82] shrink-0">
                                  {new Date(ev.timestamp).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Return Modal */}
      {returnModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setReturnModalOrder(null)} className="fixed inset-0 bg-black/65 backdrop-blur-xs" />
          <div className="relative z-10 w-full max-w-md bg-white border border-black/10 rounded-[32px] shadow-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-extrabold text-[#111111]">
              Request Return for {returnModalOrder._id}
            </h3>
            <form onSubmit={handleRequestReturn} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#111111] mb-1.5">Reason for Return</label>
                <textarea
                  rows={3}
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Describe item defect, sizing issue, or wrong item delivered..."
                  className="w-full px-4 py-3 bg-[#F4F4F0] border border-black/10 rounded-2xl outline-none focus:border-[#111111]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnModalOrder(null)}
                  className="px-4 py-2 border border-black/10 rounded-full font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Return Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
