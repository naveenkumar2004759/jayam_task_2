'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, X } from 'lucide-react';
import AdminLayout from '../../../components/AdminLayout';
import { adminFetch, formatRs } from '../../../lib/api';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null); // { user, orders }
  const dialogRef = useRef(null);

  const loadUsers = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);

    adminFetch(`/api/admin/users?${params.toString()}`)
      .then((d) => setUsers(d.users || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (detail && !dlg.open) dlg.showModal();
    else if (!detail && dlg.open) dlg.close();
  }, [detail]);

  const toggleUserStatus = async (u) => {
    const nextStatus = u.status === 'Active' ? 'Inactive' : 'Active';
    await adminFetch(`/api/admin/users/${u._id}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    loadUsers();
  };

  const openUserDetail = async (id) => {
    const d = await adminFetch(`/api/admin/users/${id}`);
    setDetail({ user: d.user, orders: d.orders || [] });
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Management</h1>
          <p className="text-sm text-slate-600">
            View registered customers, purchase history, wishlists, and manage account status.
          </p>
        </div>

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
          <input
            type="search"
            placeholder="Search by name, email, user ID, mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Account Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading customers...</p>
          ) : (
            <div tabIndex={0} role="region" aria-label="Admin Customers Table" className="table-wrapper">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">User ID</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Mobile</th>
                    <th className="py-3 pr-4">Registered</th>
                    <th className="py-3 pr-4">Successful Orders</th>
                    <th className="py-3 pr-4">Purchase Amount</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <th className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">
                        {u.userId}
                      </th>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{u.name || '—'}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{u.mobile || '—'}</td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-800">{u.successfulOrders}</td>
                      <td className="py-3 pr-4 font-bold text-slate-900">
                        {formatRs(u.totalPurchaseAmount)}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openUserDetail(u._id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Details
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              u.status === 'Active'
                                ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Customer Detail Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setDetail(null)}
        aria-labelledby="cust-detail-title"
        className="m-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        {detail && (
          <div className="max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h1 id="cust-detail-title" className="text-lg font-bold text-slate-900">
                  {detail.user.name || detail.user.email}
                </h1>
                <p className="font-mono text-xs text-slate-500">{detail.user.userId}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label="Close customer details"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              <div>
                <h2 className="font-bold text-slate-900">Order History ({detail.orders.length})</h2>
                {detail.orders.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">No orders placed.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {detail.orders.map((o) => (
                      <li key={o.orderId} className="flex justify-between p-3 text-xs">
                        <span>
                          <strong className="font-mono">{o.orderId}</strong> • {o.paymentStatus} /{' '}
                          {o.orderStatus}
                        </span>
                        <span className="font-bold">{formatRs(o.pricing?.finalPayable)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Wishlist ({detail.user.wishlist?.length || 0})
                </h2>
                {!detail.user.wishlist?.length ? (
                  <p className="mt-1 text-xs text-slate-500">Wishlist is empty.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {detail.user.wishlist.map((w, i) => (
                      <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                        {w.product?.name || 'Removed product'} —{' '}
                        {w.product ? formatRs(w.product.offerPrice) : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </AdminLayout>
  );
}
