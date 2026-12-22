'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Heart,
  UserCog,
  LogOut,
  Store,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

const NAV_ITEMS = [
  { href: '/user', label: 'Overview', icon: LayoutDashboard },
  { href: '/user/orders', label: 'My Orders', icon: Package },
  { href: '/user/wishlist', label: 'Wishlist', icon: Heart },
  { href: '/user/profile', label: 'Profile & Addresses', icon: UserCog },
];

export default function UserDashboardLayout({ children }) {
  const pathname = usePathname();
  const { user, authLoading, setLoginModalOpen, logoutUser } = useStore();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
        Loading Customer Dashboard...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto h-12 w-12 text-indigo-600" />
          <h1 className="mt-4 text-xl font-bold text-gray-900">Customer Dashboard</h1>
          <p className="mt-2 text-sm text-gray-600">
            Sign in with your email OTP to view your orders, invoices, wishlist, and saved addresses.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Sign In via Email OTP
            </button>
            <Link
              href="/"
              className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/user" className="text-lg font-extrabold text-indigo-700">
              ROUND • Customer Portal
            </Link>
            <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 sm:inline">
              {user.userId}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <Store className="h-3.5 w-3.5" /> Storefront
            </Link>
            <button
              type="button"
              onClick={logoutUser}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-5">
        <aside className="space-y-1.5 lg:col-span-1">
          <div className="mb-4 rounded-2xl border border-gray-200 bg-white p-4">
            <p className="truncate text-sm font-bold text-gray-900">{user.name || 'Customer'}</p>
            <p className="truncate text-xs text-gray-500">{user.email}</p>
          </div>

          <nav aria-label="User dashboard navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/user'
                  ? pathname === '/user'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-700 hover:bg-white hover:text-indigo-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-4">{children}</main>
      </div>
    </div>
  );
}
