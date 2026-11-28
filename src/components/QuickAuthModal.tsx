import React, { useState, useEffect } from 'react';
import { FiX, FiEye, FiEyeOff, FiShield } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { authService } from '../services/api.ts';

interface QuickAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const QuickAuthModal: React.FC<QuickAuthModalProps> = ({ isOpen, onClose, initialMode = 'login' }) => {
  const { login, register, claimAdmin, needsAdminClaim, adminEmailHint } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'login' | 'register' | 'forgot' | 'adminSetup'>(initialMode);
  const [roleChoice, setRoleChoice] = useState<'customer' | 'seller'>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [gstin, setGstin] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialMode);
    setError(null);
    setResetRequested(false);
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.success) {
      showToast(`Signed in as ${res.user?.name}`, 'success');
      onClose();
    } else {
      setError(res.message || 'Sign in failed.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await register({
      name,
      email,
      password,
      phone,
      role: roleChoice,
      storeName: roleChoice === 'seller' ? storeName : undefined,
      gstin: roleChoice === 'seller' ? gstin : undefined,
      businessAddress: roleChoice === 'seller' ? businessAddress : undefined
    });
    setLoading(false);
    if (res.success) {
      showToast(
        roleChoice === 'seller'
          ? 'Seller account registered. Admin approval is pending.'
          : 'Welcome to BazaarKart!',
        'success'
      );
      onClose();
    } else {
      setError(res.message || 'Registration failed.');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!resetRequested) {
        const res = await authService.forgotPassword(email);
        if (res.success) {
          setResetRequested(true);
          showToast(res.message, 'info');
        }
      } else {
        const res = await authService.resetPassword({ email, resetCode, newPassword });
        if (res.success) {
          showToast(res.message, 'success');
          setTab('login');
          setResetRequested(false);
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (adminPassword.length < 8) {
      setError('Admin password must be at least 8 characters.');
      return;
    }
    if (adminPassword !== adminConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const res = await claimAdmin(adminPassword);
    setLoading(false);
    if (res.success) {
      showToast('Admin credentials configured. Signed in as Admin.', 'success');
      onClose();
    } else {
      setError(res.message || 'Admin setup failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div onClick={onClose} className="fixed inset-0 bg-black/65 backdrop-blur-xs" />

      <div className="relative z-10 w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 border border-black/10">
        {/* Left Botanical Olive Editorial Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#27351B] via-[#3E502C] to-[#233018] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              {tab === 'login'
                ? 'Sign In'
                : tab === 'register'
                ? 'Create Account'
                : tab === 'adminSetup'
                ? 'Admin Setup'
                : 'Reset Password'}
            </h2>
            <p className="text-xs text-[#DCE5CF] mt-2 leading-relaxed">
              Access your orders, wishlist, multiple delivery addresses, and marketplace dashboards in INR.
            </p>
          </div>

          <div className="space-y-3">
            {needsAdminClaim && (
              <div className="bg-black/25 border border-white/15 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E4ECD8]">
                  <FiShield className="w-3.5 h-3.5" />
                  <span>First-Run Admin Setup</span>
                </div>
                <p className="text-[11px] text-[#DCE5CF] leading-relaxed">
                  No admin password is set yet. Claim administrator access once before sharing your store.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTab('adminSetup');
                    setError(null);
                  }}
                  className="w-full px-3 py-2 bg-white text-[#111111] hover:bg-[#F4F4F0] rounded-full text-xs font-bold cursor-pointer transition-colors"
                >
                  Claim Admin Access
                </button>
              </div>
            )}

            <div className="bg-black/20 border border-white/10 rounded-2xl p-3.5 text-[11px] text-[#DCE5CF] space-y-1">
              <p className="font-bold uppercase tracking-wider text-white">Account Security</p>
              <p className="text-[#CBD8BA]">
                Passwords require at least 8 characters and are protected with server-side bcrypt hashing.
              </p>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F4F4F0] hover:bg-[#111111] hover:text-white text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
          >
            <FiX className="w-4 h-4" />
          </button>

          {error && (
            <div className="mb-4 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-bold text-[#111111]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('forgot');
                      setError(null);
                    }}
                    className="text-xs font-semibold text-[#3A4D28] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-4 pr-10 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3.5 top-3 text-[#666660] hover:text-[#111111] cursor-pointer"
                  >
                    {showPwd ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#111111] hover:bg-[#27351B] text-white text-sm font-bold rounded-full cursor-pointer transition-colors"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="text-center text-xs text-[#666660] pt-2">
                New to BazaarKart?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError(null);
                  }}
                  className="font-bold text-[#3A4D28] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              {/* Role Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F4F0] rounded-full text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setRoleChoice('customer')}
                  className={`py-2 rounded-full cursor-pointer transition-colors ${
                    roleChoice === 'customer' ? 'bg-[#111111] text-white shadow-xs' : 'text-[#575752]'
                  }`}
                >
                  Customer
                </button>
                <button
                  type="button"
                  onClick={() => setRoleChoice('seller')}
                  className={`py-2 rounded-full cursor-pointer transition-colors ${
                    roleChoice === 'seller' ? 'bg-[#111111] text-white shadow-xs' : 'text-[#575752]'
                  }`}
                >
                  Seller Account
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>

              {roleChoice === 'seller' && (
                <div className="space-y-3 pt-2 border-t border-black/5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">Store Name *</label>
                      <input
                        type="text"
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="e.g. Apex Electronics"
                        className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">GSTIN *</label>
                      <input
                        type="text"
                        required
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value)}
                        placeholder="27AAACR5055K1Z5"
                        className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111] uppercase"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">Business Address</label>
                    <input
                      type="text"
                      value={businessAddress}
                      onChange={(e) => setBusinessAddress(e.target.value)}
                      placeholder="City, State, PIN Code"
                      className="w-full px-3.5 py-2 text-xs bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#111111] hover:bg-[#27351B] text-white text-sm font-bold rounded-full cursor-pointer transition-colors"
              >
                {loading
                  ? 'Creating Account...'
                  : roleChoice === 'seller'
                  ? 'Register as Seller'
                  : 'Create Customer Account'}
              </button>

              <p className="text-center text-xs text-[#666660] pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                  }}
                  className="font-bold text-[#3A4D28] hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </p>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">Registered Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>

              {resetRequested && (
                <>
                  <div className="p-3 bg-[#F4F4F0] border border-black/8 rounded-2xl text-xs text-[#111111]">
                    If an account matches this email, enter the reset code sent to your inbox along with a new password.
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">Reset Code</label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="Enter reset code"
                      className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">New Password (min 8 chars)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#111111] hover:bg-[#27351B] text-white text-sm font-bold rounded-full cursor-pointer transition-colors"
              >
                {loading ? 'Processing...' : resetRequested ? 'Update Password' : 'Request Password Reset'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setResetRequested(false);
                }}
                className="w-full text-center text-xs font-bold text-[#3A4D28] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {tab === 'adminSetup' && (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div className="p-3.5 bg-[#F4F4F0] border border-black/8 rounded-2xl text-xs text-[#575752] space-y-1">
                <p className="font-bold text-[#111111]">One-Time Administrator Setup</p>
                <p>
                  Configure a password for <span className="font-mono font-semibold">{adminEmailHint}</span>. Once claimed, this setup form locks permanently.
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">Admin Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Choose a strong admin password"
                  className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">Confirm Admin Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={adminConfirm}
                  onChange={(e) => setAdminConfirm(e.target.value)}
                  placeholder="Re-enter admin password"
                  className="w-full px-4 py-2.5 text-sm bg-[#F4F4F0] border border-black/10 rounded-full outline-none focus:border-[#111111]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#111111] hover:bg-[#27351B] text-white text-sm font-bold rounded-full cursor-pointer transition-colors"
              >
                {loading ? 'Securing Admin Account...' : 'Set Admin Password & Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className="w-full text-center text-xs font-bold text-[#3A4D28] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
