import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiSearch,
  FiShoppingBag,
  FiHeart,
  FiUser,
  FiBell,
  FiLogOut,
  FiPackage,
  FiMenu,
  FiX,
  FiZap,
  FiChevronDown
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { productService } from '../services/api.ts';
import { formatINR } from '../utils/currency.ts';
import { ProductImage } from './ProductImage.tsx';

interface NavbarProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAuth }) => {
  const { user, isAuthenticated, notifications, unreadCount, logout, markAllNotificationsRead } = useAuth();
  const { cart, wishlistIds } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchInput, setSearchInput] = useState('');
  const [aiSearchMode, setAiSearchMode] = useState(false);
  const [suggestions, setSuggestions] = useState<
    { _id: string; name: string; category: string; brand: string; price: number; image: string }[]
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
        setShowAccountMenu(false);
        setShowNotifs(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSuggestions(false);
        setShowAccountMenu(false);
        setShowNotifs(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (aiSearchMode || searchInput.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await productService.getSuggestions(searchInput);
        if (res.success) {
          setSuggestions(res.suggestions);
          setShowSuggestions(true);
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput, aiSearchMode]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const trimmed = searchInput.trim();
    if (!trimmed) {
      navigate('/products');
      return;
    }
    if (aiSearchMode) {
      navigate(`/products?ai=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/products?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const roleDashboardPath =
    user?.role === 'seller'
      ? '/seller'
      : user?.role === 'admin'
      ? '/admin'
      : user?.role === 'delivery'
      ? '/delivery'
      : null;

  const roleDashboardLabel =
    user?.role === 'seller'
      ? 'Seller Hub'
      : user?.role === 'admin'
      ? 'Admin Console'
      : user?.role === 'delivery'
      ? 'Delivery Portal'
      : null;

  const isTrendingActive = location.pathname === '/products' && location.search.includes('sort=trending');
  const isCatalogActive = location.pathname === '/products' && !location.search.includes('sort=trending');

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#F4F4F0]/95 backdrop-blur-md text-[#111111] border-b border-black/8"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-xl sm:text-[22px] font-extrabold tracking-tight text-[#111111] whitespace-nowrap shrink-0 flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-[#111111] rounded-full"
        >
          <span className="w-3 h-3 rounded-full bg-[#3A4D28] inline-block" aria-hidden="true" />
          <span>BazaarKart</span>
        </Link>

        {/* Search Bar (Desktop) */}
        <div className="hidden md:block flex-1 max-w-md lg:max-w-lg relative">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center bg-white rounded-full overflow-hidden border border-black/8 shadow-2xs focus-within:border-[#111111] transition-colors"
          >
            <button
              type="submit"
              aria-label="Submit search"
              className="pl-4 pr-2 py-2.5 text-[#666660] hover:text-[#111111] transition-colors cursor-pointer"
            >
              <FiSearch className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={searchInput}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                aiSearchMode
                  ? 'Ask AI: "wireless headphones under ₹10,000"'
                  : 'Search catalog, brands & trending gear'
              }
              aria-label="Search marketplace products"
              className="w-full pr-2 py-2.5 text-sm text-[#111111] placeholder:text-[#8A8A82] outline-none bg-transparent"
            />
            <button
              type="button"
              onClick={() => setAiSearchMode(!aiSearchMode)}
              title="Toggle AI natural language search"
              className={`mr-1.5 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                aiSearchMode
                  ? 'bg-[#3A4D28] text-white'
                  : 'bg-[#F4F4F0] text-[#575752] hover:bg-[#EAEAE5] hover:text-[#111111]'
              }`}
            >
              <FiZap className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
          </form>

          {/* Search Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white text-[#111111] rounded-3xl shadow-xl border border-black/8 divide-y divide-black/5 z-50 overflow-hidden">
              {suggestions.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  onClick={() => {
                    setShowSuggestions(false);
                    navigate(`/product/${s._id}`);
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F4F4F0] text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductImage
                      src={s.image}
                      alt={s.name}
                      className={`w-10 h-10 rounded-xl bg-[#EAEAE5] shrink-0 ${
                        s.image.endsWith('.svg') ? 'object-contain p-1' : 'object-cover'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111111] truncate">{s.name}</p>
                      <p className="text-[11px] text-[#666660]">
                        {s.brand} · {s.category}
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-xs font-extrabold text-[#111111] tabular-nums shrink-0">
                    {formatINR(s.price)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zone 2 & 3: Navigation & Primary Actions */}
        <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 text-sm font-medium shrink-0">
          <Link
            to="/products?sort=trending"
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isTrendingActive
                ? 'bg-[#111111] text-white'
                : 'text-[#575752] hover:text-[#111111] hover:bg-[#EAEAE5]'
            }`}
          >
            Trending
          </Link>

          <Link
            to="/products"
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isCatalogActive
                ? 'bg-[#111111] text-white'
                : 'text-[#575752] hover:text-[#111111] hover:bg-[#EAEAE5]'
            }`}
          >
            Catalog
          </Link>

          {roleDashboardPath && roleDashboardLabel && (
            <Link
              to={roleDashboardPath}
              className="px-3.5 py-1.5 bg-[#EAEAE5] hover:bg-[#DFDFD8] text-[#111111] rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {roleDashboardLabel}
            </Link>
          )}

          {isAuthenticated && (
            <Link
              to="/wishlist"
              className="w-10 h-10 rounded-full bg-white border border-black/8 hover:border-[#111111] flex items-center justify-center relative text-[#111111] transition-colors shrink-0"
              aria-label="Wishlist"
              title="Wishlist"
            >
              <FiHeart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#3A4D28] text-white text-[10px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>
          )}

          {/* Circular Notification Bell (matches mockup top-right bell button) */}
          {isAuthenticated && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs(!showNotifs);
                  setShowAccountMenu(false);
                }}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-full bg-[#EAEAE5] hover:bg-[#DFDFD8] text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
              >
                <FiBell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#111111] text-white text-[10px] font-bold px-1 min-w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2.5 w-80 bg-white text-[#111111] rounded-3xl shadow-xl border border-black/8 z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-black/5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111111]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-semibold text-[#3A4D28] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-black/5">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#666660] text-center">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div key={n._id} className={`p-3.5 text-xs ${n.isRead ? 'bg-white' : 'bg-[#F4F4F0]'}`}>
                          <p className="font-bold text-[#111111]">{n.title}</p>
                          <p className="text-[#575752] mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Account Menu / Sign In Button */}
          {isAuthenticated ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowAccountMenu(!showAccountMenu);
                  setShowNotifs(false);
                }}
                className="flex items-center gap-1.5 h-10 px-3.5 bg-white border border-black/8 hover:border-[#111111] text-[#111111] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <FiUser className="w-3.5 h-3.5 text-[#3A4D28]" />
                <span className="max-w-24 truncate">{user?.name.split(' ')[0]}</span>
                <FiChevronDown className="w-3.5 h-3.5 text-[#666660]" />
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 mt-2.5 w-56 bg-white text-[#111111] rounded-3xl shadow-xl border border-black/8 py-2 z-50 text-xs overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-black/5">
                    <p className="font-bold text-[#111111] truncate">{user?.name}</p>
                    <p className="text-[11px] text-[#666660] capitalize">{user?.role} account</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-[#F4F4F0] transition-colors"
                  >
                    <FiUser className="w-3.5 h-3.5 text-[#666660]" />
                    <span>My Profile &amp; Addresses</span>
                  </Link>
                  <Link
                    to="/orders"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-[#F4F4F0] transition-colors"
                  >
                    <FiPackage className="w-3.5 h-3.5 text-[#666660]" />
                    <span>My Orders</span>
                  </Link>
                  <Link
                    to="/wishlist"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-[#F4F4F0] transition-colors"
                  >
                    <FiHeart className="w-3.5 h-3.5 text-[#666660]" />
                    <span>Wishlist</span>
                  </Link>
                  <div className="border-t border-black/5 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setShowAccountMenu(false);
                      navigate('/');
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-4 py-2.5 text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                  >
                    <FiLogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="h-10 px-4 bg-white border border-black/10 hover:border-[#111111] text-[#111111] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Sign In
            </button>
          )}

          {/* Primary Obsidian Bag CTA */}
          <Link
            to="/cart"
            className="h-10 px-4 rounded-full bg-[#111111] hover:bg-[#27351B] text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors shadow-xs"
          >
            <FiShoppingBag className="w-4 h-4" />
            <span>Bag</span>
            <span className="bg-white/20 text-white text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums">
              {cart.totalItems}
            </span>
          </Link>
        </nav>

        {/* Mobile Actions */}
        <div className="flex md:hidden items-center gap-2.5 shrink-0">
          <Link
            to="/cart"
            className="relative w-10 h-10 rounded-full bg-[#111111] text-white flex items-center justify-center"
            aria-label="Bag"
          >
            <FiShoppingBag className="w-4 h-4" />
            {cart.totalItems > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#3A4D28] text-white text-[10px] font-bold px-1.5 min-w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                {cart.totalItems}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Menu"
            className="w-10 h-10 rounded-full bg-[#EAEAE5] text-[#111111] flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <FiX className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Search */}
      <div className="md:hidden px-4 pb-3">
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center bg-white rounded-full overflow-hidden border border-black/8 shadow-2xs"
        >
          <button type="submit" aria-label="Search" className="pl-3.5 pr-1.5 py-2 text-[#666660]">
            <FiSearch className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products, brands in INR..."
            className="w-full pr-2 py-2 text-xs text-[#111111] placeholder:text-[#8A8A82] outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={() => setAiSearchMode(!aiSearchMode)}
            className={`mr-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
              aiSearchMode ? 'bg-[#3A4D28] text-white' : 'bg-[#F4F4F0] text-[#575752]'
            }`}
          >
            AI
          </button>
        </form>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white text-[#111111] border-t border-black/8 px-4 py-4 space-y-2 text-xs font-semibold">
          <Link
            to="/products?sort=trending"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 border-b border-black/5 text-[#3A4D28] font-bold"
          >
            Trending Products
          </Link>
          <Link
            to="/products"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 border-b border-black/5"
          >
            Browse Catalog
          </Link>
          {roleDashboardPath && roleDashboardLabel && (
            <Link
              to={roleDashboardPath}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-[#3A4D28] border-b border-black/5"
            >
              {roleDashboardLabel}
            </Link>
          )}
          {isAuthenticated ? (
            <>
              <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className="block py-2 border-b border-black/5">
                My Orders
              </Link>
              <Link to="/wishlist" onClick={() => setMobileMenuOpen(false)} className="block py-2 border-b border-black/5">
                Wishlist ({wishlistIds.length})
              </Link>
              <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="block py-2 border-b border-black/5">
                Profile &amp; Addresses
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left py-2 text-red-600"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth('login');
              }}
              className="w-full py-3 bg-[#111111] text-white rounded-full font-bold"
            >
              Sign In / Register
            </button>
          )}
        </div>
      )}
    </header>
  );
};
