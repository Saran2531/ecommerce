import React, { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiUpload, FiX, FiPackage } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { sellerService, productService } from '../services/api.ts';
import { Product, Order, SellerProfile, Category } from '../types/index.ts';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from '../components/ProductImage.tsx';

interface SellerDashboardPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const SellerDashboardPage: React.FC<SellerDashboardPageProps> = ({ onOpenAuth }) => {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [analytics, setAnalytics] = useState({
    totalProducts: 0,
    lowStockCount: 0,
    totalOrders: 0,
    unitsSold: 0,
    grossRevenue: 0,
    commissionDeducted: 0,
    netEarnings: 0
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tab, setTab] = useState<'products' | 'orders'>('products');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'Electronics',
    brand: '',
    mrp: '',
    price: '',
    stock: '',
    imageUrl: '/src/assets/images/product_smartphone_pro_1795055126893.jpg'
  });

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, catRes] = await Promise.all([sellerService.getDashboard(), productService.getCategories()]);
      if (dashRes.success) {
        setSeller(dashRes.seller);
        setAnalytics(dashRes.analytics);
        setProducts(dashRes.products);
        setOrders(dashRes.orders);
      }
      if (catRes.success) setCategories(catRes.categories);
    } catch {
      // handled via guard
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'seller' || user?.role === 'admin')) {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  if (!isAuthenticated || (user?.role !== 'seller' && user?.role !== 'admin')) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 space-y-4">
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Seller Hub Access Required</h1>
          <p className="text-xs text-[#666660]">
            Sign in with an approved Seller account (or register a Seller account) to manage inventory &amp; orders.
          </p>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-bold rounded-full cursor-pointer"
          >
            Sign In as Seller
          </button>
        </div>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm({
      name: '',
      description: '',
      category: categories[0]?.name || 'Electronics',
      brand: '',
      mrp: '',
      price: '',
      stock: '15',
      imageUrl: '/src/assets/images/product_smartphone_pro_1795055126893.jpg'
    });
    setModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setForm({
      name: prod.name,
      description: prod.description,
      category: prod.category,
      brand: prod.brand,
      mrp: String(prod.mrp),
      price: String(prod.price),
      stock: String(prod.stock),
      imageUrl: prod.images[0] || '/src/assets/images/product_smartphone_pro_1795055126893.jpg'
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await sellerService.uploadImage(String(reader.result), file.name);
        if (res.success) {
          setForm((f) => ({ ...f, imageUrl: res.url }));
          showToast('Image uploaded to marketplace storage.', 'success');
        }
      } catch {
        showToast('Image upload failed.', 'error');
      } finally {
        setUploadingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        description: form.description,
        category: form.category,
        brand: form.brand,
        mrp: Number(form.mrp),
        price: Number(form.price),
        stock: Number(form.stock),
        images: editingProduct ? [form.imageUrl, ...editingProduct.images.slice(1)] : [form.imageUrl]
      };
      if (editingProduct) {
        await productService.updateProduct(editingProduct._id, payload);
        showToast('Product updated.', 'success');
      } else {
        await productService.createProduct(payload);
        showToast('New product published to catalog.', 'success');
      }
      setModalOpen(false);
      loadDashboard();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Failed to save product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await productService.deleteProduct(id);
      setDeleteConfirmId(null);
      showToast('Product deleted.', 'info');
      loadDashboard();
    } catch {
      showToast('Could not delete product.', 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await sellerService.updateOrderStatus(orderId, status);
      if (res.success) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
        showToast(`Order ${orderId} updated to ${status}.`, 'success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Could not update order.', 'error');
    }
  };

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="bg-white border border-black/5 rounded-[32px] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#3A4D28]">Seller Hub</p>
            <h1 className="font-display text-2xl font-extrabold text-[#111111]">
              {seller ? seller.storeName : 'Seller Management'}
            </h1>
            {seller && (
              <p className="text-xs text-[#666660] mt-0.5">
                GSTIN: <span className="font-mono">{seller.gstin}</span> · Approval:{' '}
                <strong
                  className={
                    seller.approvalStatus === 'approved'
                      ? 'text-[#3A4D28]'
                      : seller.approvalStatus === 'rejected'
                      ? 'text-red-600'
                      : 'text-amber-700'
                  }
                >
                  {seller.approvalStatus.toUpperCase()}
                </strong>{' '}
                · Platform Fee: {seller.commissionRate}%
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2.5 bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold rounded-full flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Gross Sales', value: formatINR(analytics.grossRevenue) },
            { label: 'Commission Deducted', value: formatINR(analytics.commissionDeducted) },
            { label: 'Net Earnings', value: formatINR(analytics.netEarnings) },
            { label: 'Active Orders', value: analytics.totalOrders.toLocaleString('en-IN') },
            { label: 'Low Stock Alerts', value: String(analytics.lowStockCount) }
          ].map((kpi) => (
            <div key={kpi.label} className="bg-white border border-black/5 rounded-3xl p-4">
              <p className="text-[11px] font-bold text-[#666660] uppercase">{kpi.label}</p>
              <p className="font-display text-xl font-extrabold text-[#111111] mt-1 tabular-nums">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              tab === 'products' ? 'bg-[#111111] text-white' : 'bg-white border border-black/8 text-[#575752]'
            }`}
          >
            My Catalog ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
              tab === 'orders' ? 'bg-[#111111] text-white' : 'bg-white border border-black/8 text-[#575752]'
            }`}
          >
            Incoming Orders ({orders.length})
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
            Loading seller workspace...
          </div>
        ) : tab === 'products' ? (
          <div className="bg-white border border-black/5 rounded-[28px] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F4F4F0] border-b border-black/5 text-[#666660] uppercase text-[11px]">
                <tr>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Price (INR)</th>
                  <th className="px-5 py-3.5">Stock</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {products.map((prod) => (
                  <tr key={prod._id} className="hover:bg-[#F4F4F0]/50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <ProductImage
                          src={prod.images[0]}
                          alt={prod.name}
                          className={`w-10 h-10 bg-[#EAEAE5] rounded-xl shrink-0 ${
                            prod.images[0]?.endsWith('.svg') ? 'object-contain p-0.5' : 'object-cover'
                          }`}
                        />
                        <div>
                          <p className="font-bold text-[#111111]">{prod.name}</p>
                          <p className="text-[11px] text-[#666660]">{prod.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#575752]">{prod.category}</td>
                    <td className="px-5 py-3.5 font-display font-bold text-[#111111] tabular-nums">
                      {formatINR(prod.price)}
                      <span className="text-[11px] text-[#8A8A82] line-through ml-1.5">{formatINR(prod.mrp)}</span>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <span className={`font-bold ${prod.stock <= 10 ? 'text-amber-700' : 'text-[#3A4D28]'}`}>
                        {prod.stock} units
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {deleteConfirmId === prod._id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod._id)}
                            className="px-3 py-1 bg-red-600 text-white rounded-full font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-3 py-1 border border-black/10 rounded-full cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="p-2 text-[#111111] hover:bg-[#EAEAE5] rounded-full cursor-pointer"
                            aria-label="Edit product"
                          >
                            <FiEdit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(prod._id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-full cursor-pointer"
                            aria-label="Delete product"
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="bg-white border border-black/5 rounded-[28px] p-8 text-center text-xs text-[#666660]">
                <FiPackage className="w-8 h-8 mx-auto mb-2 text-[#8A8A82]" />
                No customer orders received yet.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord._id}
                  className="bg-white border border-black/5 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-bold text-[#111111]">
                      <span className="font-mono">{ord._id}</span> · {ord.shippingAddress.fullName} (
                      {ord.shippingAddress.city}, {ord.shippingAddress.pincode})
                    </p>
                    <p className="text-[#575752]">
                      Current Status: <strong className="text-[#3A4D28]">{ord.orderStatus}</strong> · Payment:{' '}
                      {ord.paymentMethod} ({ord.paymentStatus})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['Confirmed', 'Processing', 'Packed', 'Shipped'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={ord.orderStatus === st || ord.orderStatus === 'Delivered' || ord.orderStatus === 'Cancelled'}
                        onClick={() => handleOrderStatus(ord._id, st)}
                        className={`px-3.5 py-1.5 rounded-full font-bold border cursor-pointer disabled:opacity-40 transition-colors ${
                          ord.orderStatus === st
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white border-black/10 text-[#111111] hover:bg-[#F4F4F0]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div onClick={() => setModalOpen(false)} className="fixed inset-0 bg-black/65 backdrop-blur-xs" />
          <div className="relative z-10 w-full max-w-lg bg-white border border-black/10 rounded-[32px] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h2 className="font-display text-base font-extrabold text-[#111111]">
                {editingProduct ? 'Edit Product' : 'Add Marketplace Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F4F4F0] text-[#111111] flex items-center justify-center cursor-pointer"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#111111] mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#111111] mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-4 py-2 border border-black/10 rounded-full bg-[#F4F4F0]"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#111111] mb-1">Brand</label>
                  <input
                    type="text"
                    required
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#111111] mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111111] mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#111111] mb-1">Stock Qty</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#111111] mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-[#F4F4F0] border border-black/10 rounded-2xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-[#111111]">Product Image (Upload or URL)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="flex-1 px-4 py-2 bg-[#F4F4F0] border border-black/10 rounded-full"
                  />
                  <label className="px-4 py-2 bg-[#EAEAE5] hover:bg-[#DFDFD8] border border-black/10 rounded-full font-bold flex items-center gap-1.5 cursor-pointer">
                    <FiUpload className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload'}</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-black/5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2 border border-black/10 rounded-full font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer"
                >
                  {editingProduct ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
