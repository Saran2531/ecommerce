import React from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiPackage, FiShoppingBag } from 'react-icons/fi';
import { Order } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from '../components/ProductImage.tsx';

interface OrderSuccessPageProps {
  order: Order | null;
}

export const OrderSuccessPage: React.FC<OrderSuccessPageProps> = ({ order }) => {
  if (!order) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 space-y-4">
          <h1 className="font-display text-lg font-extrabold text-[#111111]">No recent order found</h1>
          <Link to="/orders" className="inline-block px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full">
            Go to My Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white border border-black/5 rounded-[32px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/5 pb-5">
          <div className="flex items-start gap-3">
            <FiCheckCircle className="w-8 h-8 text-[#3A4D28] shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#111111]">Order Confirmed!</h1>
              <p className="text-xs text-[#575752] mt-1">
                Order ID <strong className="font-mono text-[#111111]">{order._id}</strong> · Status:{' '}
                <strong className="text-[#3A4D28]">{order.orderStatus}</strong>
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[11px] uppercase text-[#666660] font-semibold">Total Amount</p>
            <p className="font-display text-2xl font-extrabold text-[#111111] tabular-nums">{formatINR(order.totalAmount)}</p>
          </div>
        </div>

        {/* Address & Payment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[#F4F4F0] rounded-2xl space-y-1">
            <h2 className="font-bold text-[#111111] uppercase tracking-wide text-[11px]">Shipping To</h2>
            <p className="font-bold text-[#111111]">{order.shippingAddress.fullName}</p>
            <p className="text-[#575752]">
              {order.shippingAddress.addressLine1}, {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
              {order.shippingAddress.pincode}
            </p>
            <p className="text-[#111111] tabular-nums">Phone: {order.shippingAddress.phone}</p>
          </div>

          <div className="p-4 bg-[#F4F4F0] rounded-2xl space-y-1">
            <h2 className="font-bold text-[#111111] uppercase tracking-wide text-[11px]">Payment &amp; Delivery</h2>
            <p className="text-[#575752]">
              Method: <strong className="text-[#111111]">{order.paymentMethod}</strong> · Payment Status:{' '}
              <strong className="text-[#111111]">{order.paymentStatus}</strong>
            </p>
            {order.deliveryPartnerName && (
              <p className="text-[#575752]">
                Assigned Partner: <strong className="text-[#111111]">{order.deliveryPartnerName}</strong>
              </p>
            )}
            <p className="text-[#666660]">Placed on {new Date(order.createdAt).toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* Ordered Items */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[#666660]">Order Receipt</h2>
          <div className="border border-black/8 rounded-2xl divide-y divide-black/5 overflow-hidden">
            {order.orderItems.map((item, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-12 object-contain bg-[#EAEAE5] rounded-xl p-1 shrink-0"
                  />
                  <div>
                    <p className="font-bold text-[#111111]">{item.name}</p>
                    <p className="text-[#666660] tabular-nums">
                      Qty: {item.quantity} × {formatINR(item.price)}
                    </p>
                  </div>
                </div>
                <span className="font-display font-bold text-[#111111] tabular-nums">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/orders"
            className="px-6 py-3 bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold rounded-full flex items-center gap-2 transition-colors"
          >
            <FiPackage className="w-4 h-4" />
            <span>Track Order</span>
          </Link>
          <Link
            to="/products"
            className="px-6 py-3 bg-[#F4F4F0] hover:bg-[#EAEAE5] text-[#111111] text-xs font-bold rounded-full flex items-center gap-2 transition-colors"
          >
            <FiShoppingBag className="w-4 h-4" />
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
