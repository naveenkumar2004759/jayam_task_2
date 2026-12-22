'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Heart, ShoppingCart, User, LogIn } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function Navbar() {
  const router = useRouter();
  const { user, cartCount, openCart, wishlistIds, setLoginModalOpen, toast, showToast } =
    useStore();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  const handleWishlistClick = (e) => {
    if (!user) {
      e.preventDefault();
      showToast('Please sign in to access your personal wishlist.', 'info');
      setLoginModalOpen(true);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          {/* Logo & Main Nav */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-gray-900">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
                R
              </span>
              <span>ROUND</span>
            </Link>

            <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm font-medium text-gray-600 md:flex">
              <Link href="/" className="hover:text-indigo-600">
                Home
              </Link>
              <Link href="/products" className="hover:text-indigo-600">
                Products
              </Link>
              <Link href="/products?offers=true" className="hover:text-indigo-600">
                Offers
              </Link>
              <Link href="/user" className="hover:text-indigo-600">
                User Dashboard
              </Link>
            </nav>
          </div>

          {/* Search */}
          <search className="order-3 w-full md:order-2 md:max-w-md md:flex-1">
            <form onSubmit={handleSearch} className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input
                type="search"
                name="search"
                aria-label="Search products"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search t-shirts, hoodies, sneakers..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-9 pr-20 text-sm text-gray-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Search
              </button>
            </form>
          </search>

          {/* Actions: Wishlist, Account, Cart */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            <Link
              href="/user/wishlist"
              onClick={handleWishlistClick}
              aria-label="Wishlist"
              className="relative inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Heart className="h-4 w-4 text-rose-500" />
              <span className="hidden sm:inline">Wishlist</span>
              {wishlistIds.length > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-xs font-bold text-rose-700">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                href="/user"
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <User className="h-4 w-4 text-indigo-600" />
                <span className="hidden max-w-28 truncate sm:inline">
                  {user.name || user.email}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <LogIn className="h-4 w-4 text-indigo-600" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-gray-800"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-xs font-bold text-white">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === 'success'
              ? 'bg-emerald-600'
              : toast.type === 'error'
              ? 'bg-red-600'
              : 'bg-gray-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </>
  );
}
