'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../components/AdminLayout';
import { adminFetch, formatRs } from '../../lib/api';

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState(null);

  const loadOverview = useCallback(() => {
    adminFetch('/api/admin/overview')
      .then((d) => setOverview(d.overview))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 5000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  const metrics = [
    { label: 'Total Sales (Successful Only)', value: formatRs(overview?.totalSales ?? 0), accent: 'text-emerald-700' },
    { label: 'Total Orders', value: overview?.totalOrders ?? 0, accent: 'text-slate-900' },
    { label: 'Successful Orders', value: overview?.successfulOrders ?? 0, accent: 'text-emerald-700' },
    { label: 'Failed Orders', value: overview?.failedOrders ?? 0, accent: 'text-red-600' },
    { label: 'Cancelled Orders', value: overview?.cancelledOrders ?? 0, accent: 'text-slate-600' },
    { label: 'On Process', value: overview?.onProcessOrders ?? 0, accent: 'text-amber-700' },
    { label: 'Shipped', value: overview?.shippedOrders ?? 0, accent: 'text-blue-700' },
    { label: 'Delivered', value: overview?.deliveredOrders ?? 0, accent: 'text-emerald-700' },
    { label: 'Total Customers', value: overview?.totalCustomers ?? 0, accent: 'text-indigo-700' },
    { label: 'Total Products', value: overview?.totalProducts ?? 0, accent: 'text-indigo-700' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Operations Overview</h1>
            <p className="text-sm text-slate-600">
              Real-time metrics across orders, revenue, customers, and catalog inventory.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/orders"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Manage Orders
            </Link>
            <Link
              href="/admin/products"
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Manage Products
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {m.label}
              </p>
              <p className={`mt-2 text-2xl font-extrabold ${m.accent}`}>{m.value}</p>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
