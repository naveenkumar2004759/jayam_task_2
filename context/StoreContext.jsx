'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GUEST_CART_KEY,
  getUserToken,
  setUserToken,
  userFetch,
  apiFetch,
} from '../lib/api';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [cart, setCart] = useState({
    items: [],
    hasStockIssues: false,
    pricing: {
      subtotal: 0,
      totalMrp: 0,
      totalDiscount: 0,
      taxTotal: 0,
      shippingCharges: 0,
      finalPayable: 0,
    },
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [cartLoading, setCartLoading] = useState(false);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3600);
  }, []);

  const loadGuestCartRaw = () => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const saveGuestCartRaw = (items) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  };

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    try {
      const token = getUserToken();
      if (token) {
        const data = await userFetch('/api/cart');
        setCart({
          items: data.items || [],
          hasStockIssues: Boolean(data.hasStockIssues),
          pricing: data.pricing || {
            subtotal: 0,
            totalMrp: 0,
            totalDiscount: 0,
            taxTotal: 0,
            shippingCharges: 0,
            finalPayable: 0,
          },
        });
      } else {
        const raw = loadGuestCartRaw();
        if (raw.length === 0) {
          setCart({
            items: [],
            hasStockIssues: false,
            pricing: {
              subtotal: 0,
              totalMrp: 0,
              totalDiscount: 0,
              taxTotal: 0,
              shippingCharges: 0,
              finalPayable: 0,
            },
          });
        } else {
          const data = await apiFetch('/api/cart/validate-guest', {
            method: 'POST',
            body: { items: raw },
          });
          setCart({
            items: data.items || [],
            hasStockIssues: Boolean(data.hasStockIssues),
            pricing: data.pricing,
          });
        }
      }
    } catch {
      // Ignore transient errors
    } finally {
      setCartLoading(false);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    const token = getUserToken();
    if (!token) {
      setWishlistIds([]);
      return;
    }
    try {
      const data = await userFetch('/api/wishlist');
      const ids = (data.wishlist || []).map((w) => w._id).filter(Boolean);
      setWishlistIds(ids);
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const loadUserSession = useCallback(async () => {
    const token = getUserToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      await refreshCart();
      return;
    }
    try {
      const data = await userFetch('/api/auth/me');
      setUser(data.user);
      await Promise.all([refreshCart(), refreshWishlist()]);
    } catch {
      setUserToken(null);
      setUser(null);
      await refreshCart();
    } finally {
      setAuthLoading(false);
    }
  }, [refreshCart, refreshWishlist]);

  useEffect(() => {
    loadUserSession();
  }, [loadUserSession]);

  const handleLoginSuccess = async (token, loggedInUser) => {
    setUserToken(token);
    setUser(loggedInUser);
    setLoginModalOpen(false);

    const guestItems = loadGuestCartRaw();
    if (guestItems.length > 0) {
      try {
        await userFetch('/api/cart/sync', {
          method: 'POST',
          body: { items: guestItems },
        });
        saveGuestCartRaw([]);
      } catch {
        // Ignore sync error
      }
    }
    await Promise.all([refreshCart(), refreshWishlist()]);
    showToast(`Welcome back, ${loggedInUser.name || loggedInUser.email}!`, 'success');
  };

  const logoutUser = async () => {
    setUserToken(null);
    setUser(null);
    setWishlistIds([]);
    await refreshCart();
    showToast('Logged out successfully.', 'info');
  };

  const openCart = async () => {
    setCartOpen(true);
    await refreshCart(); // Always revalidate live stock when opening side cart
  };

  const closeCart = () => setCartOpen(false);

  const addToCart = async ({ product, colour, size, quantity = 1 }) => {
    const token = getUserToken();
    if (token) {
      const data = await userFetch('/api/cart/add', {
        method: 'POST',
        body: { productId: product._id, colour, size, quantity },
      });
      setCart({
        items: data.items,
        hasStockIssues: data.hasStockIssues,
        pricing: data.pricing,
      });
      setCartOpen(true);
      showToast('Added to cart!', 'success');
      return;
    }

    // Guest cart with backend stock check
    const variant = (product.variants || []).find(
      (v) =>
        v.colour.toLowerCase() === colour.toLowerCase() &&
        v.size.toLowerCase() === size.toLowerCase()
    );
    const available = variant ? variant.stock : 0;
    if (available <= 0) {
      throw new Error(`${colour} / ${size} is out of stock.`);
    }

    const raw = loadGuestCartRaw();
    const existing = raw.find(
      (i) =>
        i.product === product._id &&
        i.colour.toLowerCase() === colour.toLowerCase() &&
        i.size.toLowerCase() === size.toLowerCase()
    );
    const nextQty = (existing ? existing.quantity : 0) + quantity;
    if (nextQty > available) {
      throw new Error(`Only ${available} unit(s) available for ${colour} / ${size}.`);
    }
    if (existing) existing.quantity = nextQty;
    else raw.push({ _id: `guest-${Date.now()}`, product: product._id, colour, size, quantity });
    saveGuestCartRaw(raw);
    await refreshCart();
    setCartOpen(true);
    showToast('Added to cart!', 'success');
  };

  const updateCartQuantity = async (item, newQty) => {
    if (newQty < 1) return;
    const token = getUserToken();
    if (token) {
      const data = await userFetch(`/api/cart/item/${item._id}`, {
        method: 'PATCH',
        body: { quantity: newQty },
      });
      setCart({
        items: data.items,
        hasStockIssues: data.hasStockIssues,
        pricing: data.pricing,
      });
      return;
    }

    if (newQty > item.availableStock) {
      throw new Error(`Only ${item.availableStock} unit(s) available in stock.`);
    }
    const raw = loadGuestCartRaw().map((g) =>
      g.product === (item.product || item.productId) &&
      g.colour === item.colour &&
      g.size === item.size
        ? { ...g, quantity: newQty }
        : g
    );
    saveGuestCartRaw(raw);
    await refreshCart();
  };

  const removeCartItem = async (item) => {
    const token = getUserToken();
    if (token) {
      const data = await userFetch(`/api/cart/item/${item._id}`, { method: 'DELETE' });
      setCart({
        items: data.items,
        hasStockIssues: data.hasStockIssues,
        pricing: data.pricing,
      });
      return;
    }
    const raw = loadGuestCartRaw().filter(
      (g) =>
        !(
          g.product === (item.product || item.productId) &&
          g.colour === item.colour &&
          g.size === item.size
        )
    );
    saveGuestCartRaw(raw);
    await refreshCart();
  };

  const toggleWishlist = async (productId) => {
    if (!getUserToken()) {
      showToast('Please log in to save items to your wishlist.', 'info');
      setLoginModalOpen(true);
      return;
    }
    const isSaved = wishlistIds.includes(productId);
    if (isSaved) {
      await userFetch(`/api/wishlist/${productId}`, { method: 'DELETE' });
      setWishlistIds((prev) => prev.filter((id) => id !== productId));
      showToast('Removed from wishlist.', 'info');
    } else {
      await userFetch(`/api/wishlist/${productId}`, { method: 'POST' });
      setWishlistIds((prev) => [...prev, productId]);
      showToast('Saved to wishlist!', 'success');
    }
  };

  const cartCount = cart.items.reduce((sum, i) => sum + (i.quantity || 0), 0);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        loginModalOpen,
        setLoginModalOpen,
        handleLoginSuccess,
        logoutUser,
        loadUserSession,
        cart,
        cartCount,
        cartOpen,
        cartLoading,
        openCart,
        closeCart,
        refreshCart,
        addToCart,
        updateCartQuantity,
        removeCartItem,
        wishlistIds,
        toggleWishlist,
        refreshWishlist,
        toast,
        showToast,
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
