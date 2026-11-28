import React, { useEffect, useState } from 'react';
import { FiUser, FiMapPin, FiHelpCircle, FiTrash2, FiPlus } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { authService, addressService, orderService } from '../services/api.ts';
import { Address, Complaint } from '../types/index.ts';

interface ProfilePageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onOpenAuth }) => {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    label: 'Home' as 'Home' | 'Work' | 'Other',
    isDefault: false
  });

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [ticketForm, setTicketForm] = useState({ orderId: '', subject: '', description: '' });
  const [submittingTicket, setSubmittingTicket] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    Promise.all([addressService.getAddresses(), orderService.getMyComplaints()])
      .then(([aRes, cRes]) => {
        if (aRes.success) setAddresses(aRes.addresses);
        if (cRes.success) setComplaints(cRes.complaints);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  if (!isAuthenticated || !user) {
    return (
      <div className="bg-[#F4F4F0] min-h-[70vh] py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white border border-black/5 rounded-[32px] p-8 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center">
            <FiUser className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-extrabold text-[#111111]">Sign in to manage your account</h1>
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

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({ name, phone });
      if (res.success) {
        await refreshProfile();
        showToast('Profile updated.', 'success');
      }
    } catch {
      showToast('Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addressService.createAddress(addrForm);
      if (res.success) {
        setAddresses((prev) => [res.address, ...prev]);
        setShowAddrForm(false);
        setAddrForm({
          fullName: '',
          phone: '',
          addressLine1: '',
          addressLine2: '',
          city: '',
          state: '',
          pincode: '',
          label: 'Home',
          isDefault: false
        });
        showToast('Delivery address saved.', 'success');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      showToast(msg || 'Failed to save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await addressService.deleteAddress(id);
    setAddresses((prev) => prev.filter((a) => a._id !== id));
    showToast('Address removed.', 'info');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTicket(true);
    try {
      const res = await orderService.createComplaint(ticketForm);
      if (res.success) {
        setComplaints((prev) => [res.complaint, ...prev]);
        setTicketForm({ orderId: '', subject: '', description: '' });
        showToast('Support ticket submitted.', 'success');
      }
    } catch {
      showToast('Could not submit ticket.', 'error');
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <div className="bg-[#F4F4F0] min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111]">Account Settings &amp; Support</h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Profile Card */}
          <section className="lg:col-span-5 bg-white border border-black/5 rounded-[32px] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-black/5 pb-3">
              <FiUser className="w-4 h-4 text-[#3A4D28]" />
              <h2 className="font-display text-sm font-bold text-[#111111]">Personal Information</h2>
            </div>
            <form onSubmit={handleProfileSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#111111] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111111] mb-1">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full px-4 py-2.5 border border-black/5 bg-[#EAEAE5] text-[#666660] rounded-full"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111111] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>
              <p className="text-[#666660] capitalize">
                Account Role: <strong className="text-[#111111]">{user.role}</strong>
              </p>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer transition-colors"
              >
                {savingProfile ? 'Saving...' : 'Update Profile'}
              </button>
            </form>
          </section>

          {/* Saved Delivery Addresses */}
          <section className="lg:col-span-7 bg-white border border-black/5 rounded-[32px] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <div className="flex items-center gap-2">
                <FiMapPin className="w-4 h-4 text-[#3A4D28]" />
                <h2 className="font-display text-sm font-bold text-[#111111]">Saved Indian Delivery Addresses</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddrForm(!showAddrForm)}
                className="text-xs font-bold text-[#3A4D28] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <FiPlus className="w-3.5 h-3.5" />
                <span>{showAddrForm ? 'Cancel' : 'Add Address'}</span>
              </button>
            </div>

            {showAddrForm && (
              <form onSubmit={handleAddAddress} className="p-4 bg-[#F4F4F0] border border-black/8 rounded-2xl space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Recipient Name"
                    value={addrForm.fullName}
                    onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                    className="px-3.5 py-2 bg-white border border-black/10 rounded-full"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Phone (+91)"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    className="px-3.5 py-2 bg-white border border-black/10 rounded-full"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Flat / Street / Locality"
                  value={addrForm.addressLine1}
                  onChange={(e) => setAddrForm({ ...addrForm, addressLine1: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white border border-black/10 rounded-full"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="px-3.5 py-2 bg-white border border-black/10 rounded-full"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State"
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    className="px-3.5 py-2 bg-white border border-black/10 rounded-full"
                  />
                  <input
                    type="text"
                    required
                    pattern="\d{6}"
                    placeholder="6-digit PIN"
                    value={addrForm.pincode}
                    onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                    className="px-3.5 py-2 bg-white border border-black/10 rounded-full"
                  />
                </div>
                <button type="submit" className="px-5 py-2 bg-[#111111] text-white font-bold rounded-full cursor-pointer">
                  Save Address
                </button>
              </form>
            )}

            {addresses.length === 0 ? (
              <p className="text-xs text-[#666660]">No addresses saved yet.</p>
            ) : (
              <div className="divide-y divide-black/5">
                {addresses.map((a) => (
                  <div key={a._id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#111111]">
                        {a.fullName}{' '}
                        <span className="ml-1.5 px-2 py-0.5 bg-[#EAEAE5] text-[#111111] rounded-full text-[10px] font-bold uppercase">
                          {a.label}
                        </span>
                      </p>
                      <p className="text-[#575752]">
                        {a.addressLine1}, {a.city}, {a.state} - <strong className="tabular-nums">{a.pincode}</strong>
                      </p>
                      <p className="text-[#666660] tabular-nums">Phone: {a.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(a._id)}
                      aria-label="Delete address"
                      className="text-[#666660] hover:text-red-600 p-1.5 cursor-pointer"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Support & Complaints */}
        <section className="bg-white border border-black/5 rounded-[32px] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-black/5 pb-3">
              <FiHelpCircle className="w-4 h-4 text-[#3A4D28]" />
              <h2 className="font-display text-sm font-bold text-[#111111]">Raise a Support Ticket</h2>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
              <input
                type="text"
                placeholder="Order ID (optional, e.g. ORD-123456)"
                value={ticketForm.orderId}
                onChange={(e) => setTicketForm({ ...ticketForm, orderId: e.target.value })}
                className="w-full px-4 py-2.5 bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
              />
              <input
                type="text"
                required
                placeholder="Subject"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                className="w-full px-4 py-2.5 bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
              />
              <textarea
                rows={3}
                required
                placeholder="Describe your delivery, payment, or seller concern..."
                value={ticketForm.description}
                onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                className="w-full px-4 py-3 bg-[#F4F4F0] border border-black/10 rounded-2xl outline-none focus:border-[#111111]"
              />
              <button
                type="submit"
                disabled={submittingTicket}
                className="px-6 py-2.5 bg-[#111111] hover:bg-[#27351B] text-white font-bold rounded-full cursor-pointer transition-colors"
              >
                {submittingTicket ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#111111] border-b border-black/5 pb-3">
              My Support Tickets ({complaints.length})
            </h2>
            {complaints.length === 0 ? (
              <p className="text-xs text-[#666660]">No support tickets filed yet.</p>
            ) : (
              <div className="divide-y divide-black/5 text-xs">
                {complaints.map((c) => (
                  <div key={c._id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#111111]">{c.subject}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          c.status === 'Resolved'
                            ? 'bg-[#3A4D28] text-white'
                            : 'bg-[#EAEAE5] text-[#111111]'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <p className="text-[#575752]">{c.description}</p>
                    {c.adminNote && (
                      <p className="text-[#3A4D28] font-semibold">Admin Note: {c.adminNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
