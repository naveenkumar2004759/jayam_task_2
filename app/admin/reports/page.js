'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout';
import { adminFetch, formatRs } from '../../../lib/api';

export default function AdminReportsPage() {
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState({ productWise: [], dateWise: [], monthlyWise: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([adminFetch('/api/admin/overview'), adminFetch('/api/admin/reports')])
      .then(([ov, rep]) => {
        setOverview(ov.overview);
        setReports(rep.reports || { productWise: [], dateWise: [], monthlyWise: [] });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Details & Reports</h1>
          <p className="text-sm text-slate-600">
            Actual sales include Payment Success and Failed-later-approved orders only. Failed and Cancelled orders are excluded.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Total Successful Sales</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {formatRs(overview?.totalSales ?? 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Total Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{overview?.totalOrders ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Successful Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {overview?.successfulOrders ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Failed Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-red-600">{overview?.failedOrders ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Cancelled Orders</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-600">
              {overview?.cancelledOrders ?? 0}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Generating sales reports...</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Product-wise */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900">Product-wise Sales</h2>
              <div tabIndex={0} role="region" aria-label="Product-wise Sales" className="table-wrapper mt-3">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 pr-3">Units</th>
                      <th className="py-2">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.productWise.map((r) => (
                      <tr key={r._id}>
                        <th className="py-2.5 pr-3 font-medium text-slate-900">{r.name}</th>
                        <td className="py-2.5 pr-3 text-slate-700">{r.unitsSold}</td>
                        <td className="py-2.5 font-bold text-slate-900">{formatRs(r.revenue)}</td>
                      </tr>
                    ))}
                    {reports.productWise.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                          No successful sales recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Date-wise & Monthly */}
            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">Date-wise Sales</h2>
                <div tabIndex={0} role="region" aria-label="Date-wise Sales" className="table-wrapper mt-3">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reports.dateWise.map((r) => (
                        <tr key={r._id}>
                          <th className="py-2.5 pr-3 font-mono text-xs text-slate-900">{r._id}</th>
                          <td className="py-2.5 pr-3 text-slate-700">{r.ordersCount}</td>
                          <td className="py-2.5 font-bold text-slate-900">{formatRs(r.revenue)}</td>
                        </tr>
                      ))}
                      {reports.dateWise.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                            No date-wise sales yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">Monthly Summary</h2>
                <div tabIndex={0} role="region" aria-label="Monthly Summary" className="table-wrapper mt-3">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Month</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reports.monthlyWise.map((r) => (
                        <tr key={r._id}>
                          <th className="py-2.5 pr-3 font-mono text-xs text-slate-900">{r._id}</th>
                          <td className="py-2.5 pr-3 text-slate-700">{r.ordersCount}</td>
                          <td className="py-2.5 font-bold text-slate-900">{formatRs(r.revenue)}</td>
                        </tr>
                      ))}
                      {reports.monthlyWise.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                            No monthly sales yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
