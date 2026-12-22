'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Trash2, ShoppingCart } from 'lucide-react';
import UserDashboardLayout from '../../../components/UserDashboardLayout';
import { userFetch, formatRs } from '../../../lib/api';
import { useStore } from '../../../context/StoreContext';

export default function UserWishlistPage() {
  const { user, refreshCart, refreshWishlist, openCart, showToast } = useStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(() => {
    if (!user) return;
    userFetch('/api/wishlist')
      .then((d) => setItems(d.wishlist || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (productId) => {
    await userFetch(`/api/wishlist/${productId}`, { method: 'DELETE' });
    await Promise.all([loadWishlist(), refreshWishlist()]);
    showToast('Removed from wishlist.', 'info');
  };

  const handleMoveToCart = async (productId) => {
    try {
      await userFetch(`/api/wishlist/${productId}/move-to-cart`, { method: 'POST', body: {} });
      await Promise.all([loadWishlist(), refreshWishlist(), refreshCart()]);
      showToast('Moved to cart!', 'success');
      openCart();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <UserDashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Wishlist</h1>
          <p className="text-sm text-gray-600">
            Saved products with live pricing and stock availability.
          </p>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-gray-500">Loading wishlist...</p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <p className="font-semibold text-gray-800">Your wishlist is empty.</p>
            <Link href="/products" className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              Explore Products →
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item._id || item.addedAt}
                className="flex flex-col rounded-2xl border border-gray-200 bg-white p-4"
              >
                <img
                  src={item.images?.[0] || 'https://placehold.co/400x300?text=Product'}
                  alt={item.name || 'Product'}
                  className="aspect-[4/3] w-full rounded-xl object-cover"
                />
                <h2 className="mt-3 font-semibold text-gray-900">{item.name || 'Unavailable Product'}</h2>
                {!item.isUnavailable && (
                  <>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-bold text-gray-900">{formatRs(item.offerPrice)}</span>
                      {item.mrp > item.offerPrice && (
                        <span className="text-xs text-gray-400 line-through">{formatRs(item.mrp)}</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs">
                      {item.isInactive ? (
                        <span className="font-semibold text-red-600">Product Inactive</span>
                      ) : item.isOutOfStock ? (
                        <span className="font-semibold text-red-600">Out of Stock</span>
                      ) : (
                        <span className="font-semibold text-emerald-700">
                          {item.totalStock} unit(s) available
                        </span>
                      )}
                    </p>
                  </>
                )}

                <div className="mt-auto flex gap-2 pt-4">
                  <button
                    type="button"
                    disabled={item.isUnavailable || item.isInactive || item.isOutOfStock}
                    onClick={() => handleMoveToCart(item._id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" /> Move to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(item._id)}
                    aria-label="Remove from wishlist"
                    className="rounded-xl border border-gray-200 p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
}
