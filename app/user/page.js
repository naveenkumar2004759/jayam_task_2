'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import UserDashboardLayout from '../../components/UserDashboardLayout';
import { userFetch, formatRs } from '../../lib/api';
import { useStore } from '../../context/StoreContext';

export default function UserOverviewPage() {
  const { user } = useStore();
  const [summary, setSummary] = useState(null);

  const loadSummary = useCallback(() => {
    if (!user) return;
    userFetch('/api/orders/my-summary')
      .then((d) => setSummary(d.summary))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadSummary();
    const timer = setInterval(loadSummary, 5000);
    return () => clearInterval(timer);
  }, [loadSummary]);

  const cards = [
    { label: 'Total Successful Orders', value: summary?.totalSuccessfulOrders ?? 0, color: 'text-indigo-700' },
    { label: 'Processing Orders', value: summary?.processingOrders ?? 0, color: 'text-amber-700' },
    { label: 'Shipped Orders', value: summary?.shippedOrders ?? 0, color: 'text-blue-700' },
    { label: 'Delivered Orders', value: summary?.deliveredOrders ?? 0, color: 'text-emerald-700' },
    { label: 'Wishlist Items', value: summary?.wishlistCount ?? 0, color: 'text-rose-700' },
  ];

  return (
    <UserDashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard Overview</h1>
          <p className="text-sm text-gray-600">
            Live summary of your orders, shipments, and saved wishlist items.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((c) => (
            <div key={c.label} className="rounded-2xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">{c.label}</p>
              <p className={`mt-2 text-2xl font-extrabold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Recent Orders</h2>
            <Link href="/user/orders" className="text-sm font-semibold text-indigo-600 hover:underline">
              View all orders →
            </Link>
          </div>

          {!summary?.recentOrders?.length ? (
            <p className="py-8 text-center text-sm text-gray-500">No orders yet.</p>
          ) : (
            <div tabIndex={0} role="region" aria-label="Recent orders" className="table-wrapper mt-4">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Payment</th>
                    <th className="py-2.5 pr-4">Order Status</th>
                    <th className="py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {summary.recentOrders.map((ord) => (
                    <tr key={ord.orderId}>
                      <th className="py-3 pr-4 font-mono font-semibold text-gray-900">{ord.orderId}</th>
                      <td className="py-3 pr-4 text-gray-600">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-gray-900">
                        {formatRs(ord.pricing?.finalPayable)}
                      </td>
                      <td className="py-3 pr-4">{ord.paymentStatus}</td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-800">
                          {ord.orderStatus}
                        </span>
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/user/orders/${ord.orderId}`}
                          className="font-semibold text-indigo-600 hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </UserDashboardLayout>
  );
}
