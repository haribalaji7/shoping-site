import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken } from '../lib/api';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin' | 'ops';
}

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantName: string;
  sku: string;
  price: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

interface StoreContextType {
  user: User | null;
  setUser: (u: User | null) => void;
  logout: () => void;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  updateCartQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  wishlistIds: string[];
  toggleWishlist: (productId: string, variantId?: string) => Promise<void>;
  settings: Record<string, string>;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextType | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('monolith_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    localStorage.setItem('monolith_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    apiFetch<Record<string, string>>('/settings').then(setSettings).catch(() => {});
    if (getToken()) {
      apiFetch<User>('/auth/me')
        .then((u) => {
          setUser(u);
          return apiFetch<any[]>('/wishlist');
        })
        .then((w) => setWishlistIds(w.map((i) => i.product_id)))
        .catch(() => {
          localStorage.removeItem('monolith_token');
        });
    }
  }, []);

  const logout = () => {
    localStorage.removeItem('monolith_token');
    setUser(null);
    setWishlistIds([]);
    showToast('Signed out', 'info');
  };

  const addToCart = (item: CartItem) => {
    apiFetch('/cart/log', {
      method: 'POST',
      body: JSON.stringify({
        productId: item.productId,
        name: item.name,
        variantName: item.variantName,
        quantity: item.quantity
      })
    }).catch(() => {});
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === item.variantId);
      if (existing) {
        const nextQty = Math.min(item.maxStock, existing.quantity + item.quantity);
        if (nextQty === existing.quantity) {
          showToast(`Maximum available stock (${item.maxStock}) reached`, 'error');
          return prev;
        }
        showToast(`Updated ${item.name} quantity in cart`, 'success');
        return prev.map((i) => (i.variantId === item.variantId ? { ...i, quantity: nextQty } : i));
      }
      showToast(`Added ${item.name} to cart`, 'success');
      return [...prev, item];
    });
  };

  const updateCartQty = (variantId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(i.maxStock, qty) } : i))
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = async (productId: string, variantId?: string) => {
    if (!user) {
      showToast('Sign in to save items to your wishlist', 'info');
      return;
    }
    const exists = wishlistIds.includes(productId);
    try {
      if (exists) {
        await apiFetch(`/wishlist/${productId}`, { method: 'DELETE' });
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
        showToast('Removed from wishlist', 'info');
      } else {
        await apiFetch('/wishlist', { method: 'POST', body: JSON.stringify({ product_id: productId, variant_id: variantId }) });
        setWishlistIds((prev) => [...prev, productId]);
        showToast('Saved to wishlist', 'success');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = Number(cart.reduce((sum, i) => sum + i.price * i.quantity, 0).toFixed(2));

  return (
    <StoreContext.Provider
      value={{
        user, setUser, logout,
        cart, addToCart, updateCartQty, removeFromCart, clearCart, cartCount, cartSubtotal,
        wishlistIds, toggleWishlist,
        settings, toast, showToast
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
