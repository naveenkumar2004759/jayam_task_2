'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileDown, Eye } from 'lucide-react';
import UserDashboardLayout from '../../../components/UserDashboardLayout';
import { userFetch, formatRs, getUserToken } from '../../../lib/api';
import { useStore } from '../../../context/StoreContext';

export default function MyOrdersPage() {
  const { user, showToast } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(() => {
    if (!user) return;
    userFetch('/api/orders/my-orders')
      .then((d) => setOrders(d.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    loadOrders();
    // Poll every 5 seconds so automatic Delivered transitions appear without manual refresh
    const timer = setInterval(loadOrders, 5000);
    return () => clearInterval(timer);
  }, [loadOrders]);

  const downloadInvoice = async (orderId) => {
    try {
      const token = getUserToken();
      const res = await fetch(`/api/orders/my-orders/${orderId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Invoice not available for this order.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Invoice-${orderId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <UserDashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
          <p className="text-sm text-gray-600">
            Track live order status, view shipment details, and download PDF invoices for successful orders.
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-gray-500">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">No eligible orders found.</p>
          ) : (
            <div tabIndex={0} role="region" aria-label="My Orders Table" className="table-wrapper">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-3 pr-4">Order ID</th>
                    <th className="py-3 pr-4">Order Date</th>
                    <th className="py-3 pr-4">Products</th>
                    <th className="py-3 pr-4">Total Amount</th>
                    <th className="py-3 pr-4">Payment Status</th>
                    <th className="py-3 pr-4">Order Status</th>
                    <th className="py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((ord) => {
                    const canDownloadInvoice =
                      ord.paymentStatus === 'Success' &&
                      ord.orderStatus !== 'Cancelled' &&
                      Boolean(ord.invoice?.invoiceNumber);

                    return (
                      <tr key={ord.orderId} className="align-top">
                        <th className="py-3.5 pr-4 font-mono font-semibold text-gray-900">
                          {ord.orderId}
                        </th>
                        <td className="py-3.5 pr-4 text-gray-600">
                          {new Date(ord.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 pr-4 text-gray-700">
                          {ord.items.map((i, idx) => (
                            <div key={idx} className="text-xs">
                              {i.name} ({i.colour}/{i.size}) × {i.quantity}
                            </div>
                          ))}
                        </td>
                        <td className="py-3.5 pr-4 font-bold text-gray-900">
                          {formatRs(ord.pricing?.finalPayable)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              ord.paymentStatus === 'Success'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {ord.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              ord.orderStatus === 'Delivered'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.orderStatus === 'Shipped'
                                ? 'bg-blue-100 text-blue-800'
                                : ord.orderStatus === 'Cancelled'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ord.orderStatus}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-wrap gap-2">
                            <Link
                              href={`/user/orders/${ord.orderId}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </Link>
                            {canDownloadInvoice && (
                              <button
                                type="button"
                                onClick={() => downloadInvoice(ord.orderId)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                              >
                                <FileDown className="h-3.5 w-3.5" /> Invoice
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </UserDashboardLayout>
  );
}
