import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartState, CartItem, Product } from '../types/index.ts';
import { cartService, wishlistService } from '../services/api.ts';
import { useAuth } from './AuthContext.tsx';
import { useToast } from './ToastContext.tsx';

const GUEST_CART_KEY = 'bazaarkart_guest_cart';

interface CartContextType {
  cart: CartState;
  wishlistIds: string[];
  wishlistProducts: Product[];
  loading: boolean;
  addToCart: (product: Product, quantity?: number) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  toggleWishlist: (product: Product) => Promise<void>;
  refreshCartAndWishlist: () => Promise<void>;
}

const emptyCart: CartState = {
  _id: 'guest',
  items: [],
  totalItems: 0,
  mrpTotal: 0,
  subtotal: 0,
  productDiscount: 0,
  couponDiscount: 0,
  shippingCharge: 0,
  totalAmount: 0,
  freeDeliveryThreshold: 499
};

function computeGuestCart(items: CartItem[]): CartState {
  const mrpTotal = items.reduce((sum, i) => sum + i.product.mrp * i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const shippingCharge = subtotal === 0 || subtotal >= 499 ? 0 : 40;
  return {
    _id: 'guest',
    items,
    totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
    mrpTotal,
    subtotal,
    productDiscount: Math.max(0, mrpTotal - subtotal),
    couponDiscount: 0,
    shippingCharge,
    totalAmount: subtotal + shippingCharge,
    freeDeliveryThreshold: 499
  };
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshCartAndWishlist = useCallback(async () => {
    if (isAuthenticated) {
      setLoading(true);
      try {
        const guestRaw = localStorage.getItem(GUEST_CART_KEY);
        if (guestRaw) {
          try {
            const guestItems: CartItem[] = JSON.parse(guestRaw);
            for (const gi of guestItems) {
              await cartService.addToCart(gi.product._id, gi.quantity).catch(() => {});
            }
          } catch {
            // ignore
          } finally {
            localStorage.removeItem(GUEST_CART_KEY);
          }
        }
        const [cRes, wRes] = await Promise.all([cartService.getCart(), wishlistService.getWishlist()]);
        if (cRes.success) setCart(cRes.cart);
        if (wRes.success) {
          setWishlistIds(wRes.productIds);
          setWishlistProducts(wRes.products);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    } else {
      try {
        const guestRaw = localStorage.getItem(GUEST_CART_KEY);
        const guestItems: CartItem[] = guestRaw ? JSON.parse(guestRaw) : [];
        setCart(computeGuestCart(guestItems));
      } catch {
        setCart(emptyCart);
      }
      setWishlistIds([]);
      setWishlistProducts([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCartAndWishlist();
  }, [refreshCartAndWishlist]);

  const addToCart = async (product: Product, quantity = 1): Promise<boolean> => {
    if (product.stock < quantity) {
      showToast(`Only ${product.stock} unit(s) available in stock.`, 'error');
      return false;
    }

    if (isAuthenticated) {
      try {
        const res = await cartService.addToCart(product._id, quantity);
        if (res.success) {
          setCart(res.cart);
          showToast(`Added "${product.name}" to cart.`, 'success');
          return true;
        }
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        showToast(msg || 'Could not add item to cart.', 'error');
      }
      return false;
    }

    const current = [...cart.items];
    const existing = current.find((i) => i.product._id === product._id);
    if (existing) {
      if (existing.quantity + quantity > product.stock) {
        showToast(`Maximum ${product.stock} unit(s) available.`, 'error');
        return false;
      }
      existing.quantity += quantity;
    } else {
      current.push({
        product: {
          _id: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          image: product.images[0] || '/assets/products/smartphone.svg',
          mrp: product.mrp,
          price: product.price,
          stock: product.stock,
          isAvailable: product.isAvailable
        },
        quantity
      });
    }
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(current));
    setCart(computeGuestCart(current));
    showToast(`Added "${product.name}" to cart.`, 'success');
    return true;
  };

  const updateQuantity = async (productId: string, quantity: number) => {
    if (quantity <= 0) {
      await removeItem(productId);
      return;
    }
    if (isAuthenticated) {
      try {
        const res = await cartService.updateQuantity(productId, quantity);
        if (res.success) setCart(res.cart);
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
        showToast(msg || 'Could not update quantity.', 'error');
      }
      return;
    }
    const updated = cart.items.map((i) => (i.product._id === productId ? { ...i, quantity } : i));
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updated));
    setCart(computeGuestCart(updated));
  };

  const removeItem = async (productId: string) => {
    if (isAuthenticated) {
      try {
        const res = await cartService.removeItem(productId);
        if (res.success) {
          setCart(res.cart);
          showToast('Item removed from cart.', 'info');
        }
      } catch {
        showToast('Could not remove item from cart.', 'error');
      }
      return;
    }
    const updated = cart.items.filter((i) => i.product._id !== productId);
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(updated));
    setCart(computeGuestCart(updated));
    showToast('Item removed from cart.', 'info');
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      try {
        const res = await cartService.clearCart();
        if (res.success) setCart(res.cart);
      } catch {
        showToast('Could not clear cart.', 'error');
      }
      return;
    }
    localStorage.removeItem(GUEST_CART_KEY);
    setCart(emptyCart);
  };

  const applyCoupon = async (code: string): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) {
      return { success: false, message: 'Please sign in to apply marketplace coupons.' };
    }
    try {
      const res = await cartService.applyCoupon(code);
      if (res.success) {
        setCart(res.cart);
        showToast(res.message, 'success');
        return { success: true, message: res.message };
      }
      return { success: false, message: res.message };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      return { success: false, message: msg || 'Invalid coupon code.' };
    }
  };

  const toggleWishlist = async (product: Product) => {
    if (!isAuthenticated) {
      showToast('Please sign in to save items to your wishlist.', 'info');
      return;
    }
    const res = await wishlistService.toggle(product._id);
    if (res.success) {
      setWishlistIds(res.productIds);
      setWishlistProducts(res.products);
      showToast(res.message, res.added ? 'success' : 'info');
    }
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlistIds,
        wishlistProducts,
        loading,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        applyCoupon,
        toggleWishlist,
        refreshCartAndWishlist
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};
