'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  PackageSearch,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Shield,
  ExternalLink,
} from 'lucide-react';
import { adminFetch, getAdminToken, setAdminToken, apiFetch } from '../lib/api';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders & Shipments', icon: ShoppingBag },
  { href: '/admin/products', label: 'Products & Stock', icon: PackageSearch },
  { href: '/admin/users', label: 'Customers', icon: Users },
  { href: '/admin/reports', label: 'Sales Reports', icon: BarChart3 },
  { href: '/admin/config', label: 'Configurations', icon: Settings },
];

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkAdminSession = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const data = await adminFetch('/api/admin/auth/me');
      setAdmin(data.admin);
    } catch {
      setAdminToken(null);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAdminSession();
  }, [checkAdminSession]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/admin/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setAdminToken(data.token);
      setAdmin(data.admin);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAdmin(null);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Verifying Admin Session...
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-slate-100 shadow-2xl">
          <div className="flex items-center gap-2.5 text-amber-400">
            <Shield className="h-6 w-6" />
            <span className="text-xs font-bold uppercase tracking-widest">
              Restricted Admin Portal
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold text-white">Admin Sign In</h1>
          <p className="mt-1 text-sm text-slate-400">
            Independent administrative session. Does not affect customer login tabs.
          </p>

          {loginError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@roundstore.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In to Admin Console'}
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
            <p className="font-semibold text-slate-300">Default Seeded Admin:</p>
            <p className="mt-0.5 font-mono">admin@roundstore.com / Admin@123456</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Distinct Dark Slate Admin Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-950 text-slate-200 lg:flex">
        <div className="border-b border-slate-800 px-5 py-5">
          <div className="flex items-center gap-2 text-amber-400">
            <Shield className="h-5 w-5" />
            <span className="text-sm font-extrabold tracking-wide text-white">ROUND ADMIN</span>
          </div>
          <p className="mt-1 truncate text-xs text-slate-400">{admin.email}</p>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-3 py-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-amber-500 font-semibold text-slate-950'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-800 p-4">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-900"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open Storefront Tab
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out Admin
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3.5 lg:hidden">
          <span className="font-extrabold text-slate-900">ROUND ADMIN</span>
          <div className="flex flex-wrap gap-2">
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
