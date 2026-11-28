import React from 'react';
import { Link } from 'react-router-dom';

interface FooterProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenAuth }) => {
  return (
    <footer className="bg-[#1A2213] text-stone-300 mt-20 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7A9A52] inline-block" aria-hidden="true" />
            <h4 className="font-display text-sm font-bold text-white">BazaarKart</h4>
          </div>
          <p className="text-stone-400 leading-relaxed">
            India&apos;s curated multi-vendor marketplace for electronics, living essentials, fashion, and verified craft with transparent INR pricing.
          </p>
        </div>

        <div className="space-y-3">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">Catalog</h4>
          <ul className="space-y-2">
            <li><Link to="/products" className="hover:text-white transition-colors">All Products</Link></li>
            <li><Link to="/products?category=Electronics" className="hover:text-white transition-colors">Electronics</Link></li>
            <li><Link to="/products?category=Fashion" className="hover:text-white transition-colors">Fashion</Link></li>
            <li><Link to="/products?category=Home%20%26%20Kitchen" className="hover:text-white transition-colors">Home &amp; Kitchen</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">Customer Care</h4>
          <ul className="space-y-2">
            <li><Link to="/orders" className="hover:text-white transition-colors">Track Orders &amp; Returns</Link></li>
            <li><Link to="/profile" className="hover:text-white transition-colors">Saved Addresses &amp; Support</Link></li>
            <li><Link to="/wishlist" className="hover:text-white transition-colors">My Wishlist</Link></li>
            <li><Link to="/cart" className="hover:text-white transition-colors">Shopping Bag</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">Partner Portals</h4>
          <ul className="space-y-2">
            <li>
              <button type="button" onClick={() => onOpenAuth('register')} className="hover:text-white transition-colors cursor-pointer">
                Become a Seller
              </button>
            </li>
            <li><Link to="/seller" className="hover:text-white transition-colors">Seller Dashboard</Link></li>
            <li><Link to="/delivery" className="hover:text-white transition-colors">Delivery Partner Portal</Link></li>
            <li><Link to="/admin" className="hover:text-white transition-colors">Admin Console</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
        <span>© {new Date().getFullYear()} BazaarKart Marketplace Pvt. Ltd. All prices in INR (₹).</span>
        <span>Free Delivery ₹499+ · Razorpay &amp; Cash on Delivery</span>
      </div>
    </footer>
  );
};
