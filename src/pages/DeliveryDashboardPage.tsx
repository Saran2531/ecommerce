import React, { useEffect, useState } from 'react';
import { FiTruck, FiMapPin, FiCheckCircle, FiNavigation } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { deliveryService } from '../services/api.ts';
import { DeliveryPartner, Order } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';

interface DeliveryDashboardPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const DeliveryDashboardPage: React.FC<DeliveryDashboardPageProps> = ({ onOpenAuth }) => {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [partner, setPartner] = useState<DeliveryPartner | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDelivery = async () => {
    setLoading(true);
    try {
      const res = await deliveryService.getDashboard();
      if (res.success) {
        setPartner(res.partner);
        setOrders(res.orders);
      }
    } catch {
      // handled via role check
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'delivery' || user?.role === 'admin')) {
      loadDelivery();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  if (!isAuthenticated || (user?.role !== 'delivery' && user?.role !== 'admin')) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiTruck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Delivery Partner Portal</h1>
          <p className="text-xs text-[#666660]">
            Sign in with a Delivery Partner or Admin account to manage pickups &amp; last-mile delivery.
          </p>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
          >
            Sign In as Delivery Partner
          </button>
        </div>
      </div>
    );
  }

  const handleAction = async (orderId: string, action: 'pickup' | 'out_for_delivery' | 'delivered') => {
    try {
      const res = await deliveryService.updateStatus(orderId, action);
      if (res.success) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
        setPartner(res.partner);
        showToast(`Order ${orderId} updated: ${res.order.orderStatus}`, 'success');
      }
    } catch {
      showToast('Failed to update delivery status.', 'error');
    }
  };

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {partner && (
          <div className="bg-white border border-black/5 rounded-[32px] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#3A4D28]">Delivery Partner Portal</p>
              <h1 className="font-display text-2xl font-extrabold text-[#111111]">{partner.name}</h1>
              <p className="text-xs text-[#666660] mt-0.5">
                {partner.vehicleType} · <span className="font-mono">{partner.vehicleNumber}</span> · Zone: {partner.zone}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase font-bold text-[#666660]">Completed Deliveries</p>
              <p className="font-display text-2xl font-extrabold text-[#3A4D28] tabular-nums">{partner.completedDeliveries}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
            Loading assigned deliveries...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-black/5 rounded-[28px] p-10 text-center text-xs text-[#666660]">
            No active deliveries assigned right now.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div
                key={ord._id}
                className="bg-white border border-black/5 rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-[#111111] text-sm">{ord._id}</span>
                    <span className="px-2.5 py-0.5 bg-[#EAEAE5] text-[#111111] rounded-full font-bold">
                      {ord.orderStatus}
                    </span>
                    {ord.paymentMethod === 'COD' && ord.paymentStatus !== 'Paid' && (
                      <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 rounded-full font-bold tabular-nums">
                        Collect COD: {formatINR(ord.totalAmount)}
                      </span>
                    )}
                  </div>
                  <p className="text-[#575752] flex items-center gap-1.5">
                    <FiMapPin className="w-3.5 h-3.5 text-[#3A4D28] shrink-0" />
                    <span>
                      <strong className="text-[#111111]">{ord.shippingAddress.fullName}</strong> —{' '}
                      {ord.shippingAddress.addressLine1}, {ord.shippingAddress.city}, {ord.shippingAddress.state} -{' '}
                      {ord.shippingAddress.pincode}
                    </span>
                  </p>
                  <p className="text-[#666660] tabular-nums">
                    Customer Phone: {ord.shippingAddress.phone} · {ord.orderItems.length} item(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={ord.orderStatus === 'Delivered'}
                    onClick={() => handleAction(ord._id, 'pickup')}
                    className="px-4 py-2 border border-black/10 hover:bg-[#F4F4F0] disabled:opacity-40 rounded-full font-bold cursor-pointer"
                  >
                    Mark Picked Up
                  </button>
                  <button
                    type="button"
                    disabled={ord.orderStatus === 'Delivered'}
                    onClick={() => handleAction(ord._id, 'out_for_delivery')}
                    className="px-4 py-2 bg-[#111111] hover:bg-[#27351B] disabled:opacity-40 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FiNavigation className="w-3.5 h-3.5" />
                    <span>Out for Delivery</span>
                  </button>
                  <button
                    type="button"
                    disabled={ord.orderStatus === 'Delivered'}
                    onClick={() => handleAction(ord._id, 'delivered')}
                    className="px-4 py-2 bg-[#3A4D28] hover:bg-[#27351B] disabled:opacity-40 text-white rounded-full font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FiCheckCircle className="w-3.5 h-3.5" />
                    <span>Confirm Delivered</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
