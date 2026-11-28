import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { CartProvider } from './context/CartContext.tsx';
import { QuickViewProvider } from './context/QuickViewContext.tsx';
import { RealtimeProvider } from './context/RealtimeContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { QuickAuthModal } from './components/QuickAuthModal.tsx';
import { AiAssistantWidget } from './components/AiAssistantWidget.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ProductsPage } from './pages/ProductsPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { WishlistPage } from './pages/WishlistPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { OrderSuccessPage } from './pages/OrderSuccessPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SellerDashboardPage } from './pages/SellerDashboardPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { DeliveryDashboardPage } from './pages/DeliveryDashboardPage.tsx';
import { Order } from './types/index.ts';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

function AppShell() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4F0] font-sans text-[#111111]">
      <ScrollToTop />
      <Navbar onOpenAuth={openAuth} />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/product/:id" element={<ProductDetailPage onOpenAuth={openAuth} />} />
          <Route path="/cart" element={<CartPage onOpenAuth={openAuth} />} />
          <Route path="/wishlist" element={<WishlistPage onOpenAuth={openAuth} />} />
          <Route
            path="/checkout"
            element={<CheckoutPage onOpenAuth={openAuth} onOrderComplete={(ord) => setLastOrder(ord)} />}
          />
          <Route path="/order-success" element={<OrderSuccessPage order={lastOrder} />} />
          <Route path="/orders" element={<OrdersPage onOpenAuth={openAuth} />} />
          <Route path="/profile" element={<ProfilePage onOpenAuth={openAuth} />} />
          <Route path="/seller" element={<SellerDashboardPage onOpenAuth={openAuth} />} />
          <Route path="/admin" element={<AdminPage onOpenAuth={openAuth} />} />
          <Route path="/delivery" element={<DeliveryDashboardPage onOpenAuth={openAuth} />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      <Footer onOpenAuth={openAuth} />
      <QuickAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
      />
      <AiAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <RealtimeProvider>
            <CartProvider>
              <QuickViewProvider>
                <AppShell />
              </QuickViewProvider>
            </CartProvider>
          </RealtimeProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
