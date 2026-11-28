import React, { useEffect, useState } from 'react';
import { FiShield, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { adminService } from '../services/api.ts';
import { User, SellerProfile, DeliveryPartner, Order, Category, Coupon, Complaint } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';

interface AdminPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onOpenAuth }) => {
  const { user, isAuthenticated, needsAdminClaim, adminEmailHint, claimAdmin } = useAuth();
  const { showToast } = useToast();

  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'sellers' | 'customers' | 'orders' | 'catalog' | 'complaints'>('overview');
  const [analytics, setAnalytics] = useState({
    totalCustomers: 0,
    totalSellers: 0,
    pendingSellers: 0,
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    platformCommissionRate: 8,
    platformCommissionEarned: 0
  });
  const [customers, setCustomers] = useState<User[]>([]);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartner[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  const [commissionInput, setCommissionInput] = useState('8');
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: '10',
    minOrderAmount: '1000',
    maxDiscount: '500',
    daysValid: '30'
  });

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const res = await adminService.getDashboard();
      if (res.success) {
        setAnalytics(res.analytics);
        setCommissionInput(String(res.analytics.platformCommissionRate));
        setCustomers(res.customers);
        setSellers(res.sellers);
        setDeliveryPartners(res.deliveryPartners);
        setOrders(res.orders);
        setCategories(res.categories);
        setCoupons(res.coupons);
        setComplaints(res.complaints);
      }
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === 'admin') {
      loadAdmin();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  const handleClaimAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (claimPassword.length < 8) {
      showToast('Admin password must be at least 8 characters.', 'error');
      return;
    }
    if (claimPassword !== claimConfirm) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    setClaimLoading(true);
    const res = await claimAdmin(claimPassword);
    setClaimLoading(false);
    if (res.success) {
      showToast('Admin password configured. Welcome to the Admin Console.', 'success');
    } else {
      showToast(res.message || 'Could not claim admin access.', 'error');
    }
  };

  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiShield className="w-6 h-6" />
          </div>
          {needsAdminClaim ? (
            <>
              <h1 className="font-display text-lg font-extrabold text-[#111111]">First-Run Admin Setup</h1>
              <p className="text-xs text-[#666660]">
                Set an administrator password for <span className="font-mono font-semibold text-[#111111]">{adminEmailHint}</span> (or configure <span className="font-mono">ADMIN_PASSCODE</span> in Secrets). Once claimed, this form locks automatically.
              </p>
              <form onSubmit={handleClaimAdminSubmit} className="space-y-3 text-left">
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Admin password (min 8 chars)"
                  className="w-full px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimConfirm}
                  onChange={(e) => setClaimConfirm(e.target.value)}
                  placeholder="Confirm admin password"
                  className="w-full px-4 py-2.5 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  disabled={claimLoading}
                  className="w-full px-6 py-3 bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold rounded-full cursor-pointer transition-colors"
                >
                  {claimLoading ? 'Securing Admin Account...' : 'Set Admin Password & Open Console'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="font-display text-lg font-extrabold text-[#111111]">Admin Console Access Required</h1>
              <p className="text-xs text-[#666660]">
                Sign in with your administrator credentials to manage sellers, orders, and marketplace settings.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Sign In as Admin
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const handleCommissionSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminService.updateCommission(Number(commissionInput));
      if (res.success) {
        showToast(`Platform commission updated to ${res.rate}%.`, 'success');
        loadAdmin();
      }
    } catch {
      showToast('Invalid commission rate.', 'error');
    }
  };

  const handleSellerApproval = async (sellerId: string, status: 'approved' | 'rejected') => {
    await adminService.updateSellerApproval(sellerId, status);
    showToast(`Seller marked as ${status}.`, 'success');
    loadAdmin();
  };

  const handleToggleUser = async (userId: string) => {
    await adminService.toggleUser(userId);
    showToast('Customer status updated.', 'info');
    loadAdmin();
  };

  const handleOrderUpdate = async (
    orderId: string,
    payload: { orderStatus?: string; deliveryPartnerId?: string; refundStatus?: string }
  ) => {
    const res = await adminService.updateOrder(orderId, payload);
    if (res.success) {
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
      showToast(`Order ${orderId} updated.`, 'success');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminService.createCategory(newCategory);
      setNewCategory({ name: '', description: '' });
      showToast('Category added.', 'success');
      loadAdmin();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not add category.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminService.createCoupon({
        code: newCoupon.code,
        discountType: newCoupon.discountType,
        discountValue: Number(newCoupon.discountValue),
        minOrderAmount: Number(newCoupon.minOrderAmount),
        maxDiscount: Number(newCoupon.maxDiscount),
        daysValid: Number(newCoupon.daysValid)
      });
      setNewCoupon({ ...newCoupon, code: '' });
      showToast('Coupon created.', 'success');
      loadAdmin();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not create coupon.', 'error');
    }
  };

  const handleComplaintResolve = async (id: string, status: string, adminNote: string) => {
    await adminService.updateComplaint(id, { status, adminNote });
    showToast('Support ticket updated.', 'success');
    loadAdmin();
  };

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white border border-black/5 rounded-[32px] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#3A4D28]">Marketplace Administration</p>
            <h1 className="font-display text-2xl font-extrabold text-[#111111]">BazaarKart Admin Console</h1>
          </div>
          <span className="px-4 py-2 rounded-full bg-[#F4F4F0] text-xs font-semibold text-[#575752]">
            Platform Commission: <strong className="text-[#111111] tabular-nums">{analytics.platformCommissionRate}%</strong>
          </span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[
            { label: 'Gross GMV', value: formatINR(analytics.totalRevenue) },
            { label: 'Commission Earned', value: formatINR(analytics.platformCommissionEarned) },
            { label: 'Total Orders', value: String(analytics.totalOrders) },
            { label: 'Products', value: String(analytics.totalProducts) },
            { label: 'Sellers', value: `${analytics.totalSellers} (${analytics.pendingSellers} pending)` },
            { label: 'Customers', value: String(analytics.totalCustomers) }
          ].map((k) => (
            <div key={k.label} className="bg-white border border-black/5 rounded-3xl p-4">
              <p className="text-[11px] font-bold text-[#666660] uppercase">{k.label}</p>
              <p className="font-display text-lg font-extrabold text-[#111111] mt-1 tabular-nums">{k.value}</p>
            </div>
          ))}
        </div>

        {/* Navigation Pills */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', 'Overview & Commission'],
              ['sellers', `Sellers (${sellers.length})`],
              ['customers', `Customers (${customers.length})`],
              ['orders', `Orders (${orders.length})`],
              ['catalog', 'Categories & Coupons'],
              ['complaints', `Complaints (${complaints.length})`]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                tab === key ? 'bg-[#111111] text-white' : 'bg-white border border-black/8 text-[#575752]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
            Loading marketplace telemetry...
          </div>
        ) : (
          <>
            {tab === 'overview' && (
              <div className="bg-white border border-black/5 rounded-[32px] p-6 max-w-md space-y-3 text-xs">
                <h2 className="font-display text-sm font-bold text-[#111111]">Marketplace Commission Settings</h2>
                <p className="text-[#575752]">
                  Update the global commission percentage applied across all approved sellers.
                </p>
                <form onSubmit={handleCommissionSave} className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={commissionInput}
                    onChange={(e) => setCommissionInput(e.target.value)}
                    className="w-28 px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full tabular-nums"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer"
                  >
                    Update Rate (%)
                  </button>
                </form>
              </div>
            )}

            {tab === 'sellers' && (
              <div className="bg-white border border-black/5 rounded-[28px] overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F4F4F0] border-b border-black/5 text-[11px] uppercase text-[#666660]">
                    <tr>
                      <th className="px-5 py-3.5">Store Name</th>
                      <th className="px-5 py-3.5">GSTIN</th>
                      <th className="px-5 py-3.5">Contact</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {sellers.map((s) => (
                      <tr key={s._id}>
                        <td className="px-5 py-3.5 font-bold text-[#111111]">{s.storeName}</td>
                        <td className="px-5 py-3.5 font-mono text-[#575752]">{s.gstin}</td>
                        <td className="px-5 py-3.5 text-[#575752]">
                          {s.businessEmail} · {s.phone}
                        </td>
                        <td className="px-5 py-3.5 font-bold capitalize">{s.approvalStatus}</td>
                        <td className="px-5 py-3.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => handleSellerApproval(s._id, 'approved')}
                            className="px-3 py-1 bg-[#3A4D28] text-white rounded-full font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSellerApproval(s._id, 'rejected')}
                            className="px-3 py-1 border border-red-300 text-red-600 rounded-full font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'customers' && (
              <div className="bg-white border border-black/5 rounded-[28px] overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F4F4F0] border-b border-black/5 text-[11px] uppercase text-[#666660]">
                    <tr>
                      <th className="px-5 py-3.5">Name</th>
                      <th className="px-5 py-3.5">Email</th>
                      <th className="px-5 py-3.5">Phone</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {customers.map((c) => (
                      <tr key={c._id}>
                        <td className="px-5 py-3.5 font-bold text-[#111111]">{c.name}</td>
                        <td className="px-5 py-3.5 text-[#575752]">{c.email}</td>
                        <td className="px-5 py-3.5 text-[#575752] tabular-nums">{c.phone}</td>
                        <td className="px-5 py-3.5 font-bold">{c.isActive ? 'Active' : 'Suspended'}</td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleUser(c._id)}
                            className="px-3.5 py-1 border border-black/10 rounded-full font-bold hover:bg-[#F4F4F0] cursor-pointer"
                          >
                            {c.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'orders' && (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord._id}
                    className="bg-white border border-black/5 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-[#111111]">
                        <span className="font-mono">{ord._id}</span> · {formatINR(ord.totalAmount)} ({ord.paymentMethod} /{' '}
                        {ord.paymentStatus})
                      </p>
                      <p className="text-[#575752]">
                        {ord.shippingAddress.fullName}, {ord.shippingAddress.city} ({ord.shippingAddress.pincode})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.orderStatus}
                        onChange={(e) => handleOrderUpdate(ord._id, { orderStatus: e.target.value })}
                        className="px-3 py-1.5 border border-black/10 rounded-full bg-[#F4F4F0] font-bold"
                      >
                        {[
                          'Order Placed',
                          'Confirmed',
                          'Processing',
                          'Packed',
                          'Shipped',
                          'Out for Delivery',
                          'Delivered',
                          'Cancelled',
                          'Return Requested',
                          'Returned'
                        ].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>

                      <select
                        value={ord.deliveryPartner || ''}
                        onChange={(e) => handleOrderUpdate(ord._id, { deliveryPartnerId: e.target.value })}
                        className="px-3 py-1.5 border border-black/10 rounded-full bg-[#F4F4F0]"
                      >
                        <option value="">Assign Partner</option>
                        {deliveryPartners.map((dp) => (
                          <option key={dp._id} value={dp._id}>
                            {dp.name} ({dp.zone})
                          </option>
                        ))}
                      </select>

                      <select
                        value={ord.refundStatus}
                        onChange={(e) => handleOrderUpdate(ord._id, { refundStatus: e.target.value })}
                        className="px-3 py-1.5 border border-black/10 rounded-full bg-[#F4F4F0]"
                      >
                        <option value="None">Refund: None</option>
                        <option value="Initiated">Refund: Initiated</option>
                        <option value="Completed">Refund: Completed</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'catalog' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-black/5 rounded-[32px] p-6 space-y-4 text-xs">
                  <h2 className="font-display text-sm font-bold text-[#111111]">Categories ({categories.length})</h2>
                  <form onSubmit={handleCreateCategory} className="flex gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Category Name"
                      value={newCategory.name}
                      onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                      className="flex-1 px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                    />
                    <button type="submit" className="px-5 py-2 bg-[#111111] text-white font-bold rounded-full cursor-pointer">
                      Add
                    </button>
                  </form>
                  <div className="divide-y divide-black/5">
                    {categories.map((cat) => (
                      <div key={cat._id} className="py-2.5 flex items-center justify-between">
                        <span className="font-bold text-[#111111]">{cat.name}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminService.deleteCategory(cat._id);
                            loadAdmin();
                          }}
                          className="text-[#8A8A82] hover:text-red-600 cursor-pointer"
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-black/5 rounded-[32px] p-6 space-y-4 text-xs">
                  <h2 className="font-display text-sm font-bold text-[#111111]">Marketplace Coupons ({coupons.length})</h2>
                  <form onSubmit={handleCreateCoupon} className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="CODE (e.g. FESTIVE15)"
                      value={newCoupon.code}
                      onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                      className="px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full uppercase font-mono"
                    />
                    <select
                      value={newCoupon.discountType}
                      onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value as 'percent' | 'flat' })}
                      className="px-4 py-2 border border-black/10 rounded-full bg-[#F4F4F0]"
                    >
                      <option value="percent">Percent (%)</option>
                      <option value="flat">Flat INR (₹)</option>
                    </select>
                    <input
                      type="number"
                      required
                      placeholder="Value"
                      value={newCoupon.discountValue}
                      onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: e.target.value })}
                      className="px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                    />
                    <input
                      type="number"
                      required
                      placeholder="Min Order (₹)"
                      value={newCoupon.minOrderAmount}
                      onChange={(e) => setNewCoupon({ ...newCoupon, minOrderAmount: e.target.value })}
                      className="px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                    />
                    <button type="submit" className="col-span-2 py-2.5 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer">
                      Create Coupon
                    </button>
                  </form>
                  <div className="divide-y divide-black/5">
                    {coupons.map((c) => (
                      <div key={c._id} className="py-2.5 flex items-center justify-between">
                        <div>
                          <span className="font-mono font-bold text-[#111111]">{c.code}</span>
                          <span className="text-[#666660] ml-2">
                            {c.discountType === 'percent' ? `${c.discountValue}% off` : `${formatINR(c.discountValue)} off`} · Min{' '}
                            {formatINR(c.minOrderAmount)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminService.deleteCoupon(c._id);
                            loadAdmin();
                          }}
                          className="text-[#8A8A82] hover:text-red-600 cursor-pointer"
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'complaints' && (
              <div className="space-y-3">
                {complaints.length === 0 ? (
                  <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
                    No customer support tickets filed.
                  </div>
                ) : (
                  complaints.map((c) => (
                    <div
                      key={c._id}
                      className="bg-white border border-black/5 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-[#111111]">
                          {c.subject} <span className="text-[#666660] font-normal">by {c.userName}</span>
                        </p>
                        <p className="text-[#575752]">{c.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleComplaintResolve(c._id, 'In Progress', 'Assigned to support desk.')}
                          className="px-4 py-1.5 border border-black/10 rounded-full font-bold cursor-pointer"
                        >
                          In Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => handleComplaintResolve(c._id, 'Resolved', 'Resolved by marketplace admin.')}
                          className="px-4 py-1.5 bg-[#3A4D28] text-white rounded-full font-bold cursor-pointer"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
