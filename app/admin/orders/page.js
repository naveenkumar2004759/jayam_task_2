'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Truck, CheckCircle2, XCircle, FileDown, X } from 'lucide-react';
import AdminLayout from '../../../components/AdminLayout';
import { adminFetch, formatRs, getAdminToken } from '../../../lib/api';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    paymentStatus: '',
    orderStatus: '',
    startDate: '',
    endDate: '',
  });

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [shipOrderTarget, setShipOrderTarget] = useState(null);
  const [trackingId, setTrackingId] = useState('');
  const [trackingLink, setTrackingLink] = useState('');
  const [actionMsg, setActionMsg] = useState({ text: '', type: '' });
  const [submitting, setSubmitting] = useState(false);

  const detailDialogRef = useRef(null);
  const shipDialogRef = useRef(null);

  const loadOrders = useCallback(() => {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.paymentStatus) params.set('paymentStatus', filters.paymentStatus);
    if (filters.orderStatus) params.set('orderStatus', filters.orderStatus);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);

    adminFetch(`/api/admin/orders?${params.toString()}`)
      .then((d) => {
        setOrders(d.orders || []);
        // Also refresh selectedOrder if open
        setSelectedOrder((prev) =>
          prev ? (d.orders || []).find((o) => o.orderId === prev.orderId) || prev : null
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadOrders();
    const timer = setInterval(loadOrders, 5000);
    return () => clearInterval(timer);
  }, [loadOrders]);

  useEffect(() => {
    const dlg = detailDialogRef.current;
    if (!dlg) return;
    if (selectedOrder && !dlg.open) dlg.showModal();
    else if (!selectedOrder && dlg.open) dlg.close();
  }, [selectedOrder]);

  useEffect(() => {
    const dlg = shipDialogRef.current;
    if (!dlg) return;
    if (shipOrderTarget && !dlg.open) dlg.showModal();
    else if (!shipOrderTarget && dlg.open) dlg.close();
  }, [shipOrderTarget]);

  const handleApproveFailed = async (orderId) => {
    setActionMsg({ text: '', type: '' });
    setSubmitting(true);
    try {
      const d = await adminFetch(`/api/admin/orders/${orderId}/approve-failed`, {
        method: 'POST',
        body: {},
      });
      setActionMsg({ text: d.message, type: 'success' });
      setSelectedOrder(d.order);
      loadOrders();
    } catch (err) {
      setActionMsg({ text: err.message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelFailed = async (orderId) => {
    setActionMsg({ text: '', type: '' });
    setSubmitting(true);
    try {
      const d = await adminFetch(`/api/admin/orders/${orderId}/cancel-failed`, {
        method: 'POST',
        body: {},
      });
      setActionMsg({ text: d.message, type: 'success' });
      setSelectedOrder(d.order);
      loadOrders();
    } catch (err) {
      setActionMsg({ text: err.message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOnProcess = async (orderId) => {
    setActionMsg({ text: '', type: '' });
    setSubmitting(true);
    try {
      const d = await adminFetch(`/api/admin/orders/${orderId}/cancel`, {
        method: 'POST',
        body: {},
      });
      setActionMsg({ text: d.message, type: 'success' });
      setSelectedOrder(d.order);
      loadOrders();
    } catch (err) {
      setActionMsg({ text: err.message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleShipSubmit = async (e) => {
    e.preventDefault();
    if (!shipOrderTarget) return;
    setActionMsg({ text: '', type: '' });
    setSubmitting(true);
    try {
      const d = await adminFetch(`/api/admin/orders/${shipOrderTarget.orderId}/ship`, {
        method: 'POST',
        body: { trackingId, trackingLink },
      });
      setActionMsg({ text: d.message, type: 'success' });
      setShipOrderTarget(null);
      setTrackingId('');
      setTrackingLink('');
      if (selectedOrder?.orderId === d.order.orderId) {
        setSelectedOrder(d.order);
      }
      loadOrders();
    } catch (err) {
      setActionMsg({ text: err.message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const downloadInvoice = async (orderId) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`/api/admin/orders/${orderId}/invoice`, {
        headers: { 'x-admin-token': token },
      });
      if (!res.ok) throw new Error('Unable to download invoice');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Invoice-${orderId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionMsg({ text: err.message, type: 'error' });
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Order & Shipment Management</h1>
          <p className="text-sm text-slate-600">
            Includes all successful, failed, shipped, delivered, and cancelled orders. Auto-refreshes every 5s.
          </p>
        </div>

        {actionMsg.text && (
          <div
            role="status"
            className={`rounded-xl border p-3.5 text-sm font-medium ${
              actionMsg.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {actionMsg.text}
          </div>
        )}

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="search"
            placeholder="Search Order ID, name, email..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={filters.paymentStatus}
            onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Payment Statuses</option>
            <option value="Success">Success</option>
            <option value="Failed">Failed</option>
          </select>
          <select
            value={filters.orderStatus}
            onChange={(e) => setFilters((f) => ({ ...f, orderStatus: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Order Statuses</option>
            <option value="Pending Payment">Pending Payment</option>
            <option value="On Process">On Process</option>
            <option value="Shipped">Shipped</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Orders Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading orders...</p>
          ) : orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No orders match the current filters.</p>
          ) : (
            <div tabIndex={0} role="region" aria-label="Admin Orders Table" className="table-wrapper">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">Order ID</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Amount</th>
                    <th className="py-3 pr-4">Payment</th>
                    <th className="py-3 pr-4">Order Status</th>
                    <th className="py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => (
                    <tr key={ord.orderId}>
                      <th className="py-3 pr-4 font-mono font-semibold text-slate-900">
                        {ord.orderId}
                      </th>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900">{ord.customerDetails?.name}</p>
                        <p className="text-xs text-slate-500">{ord.customerDetails?.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        {new Date(ord.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 pr-4 font-bold text-slate-900">
                        {formatRs(ord.pricing?.finalPayable)}
                      </td>
                      <td className="py-3 pr-4">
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
                      <td className="py-3 pr-4">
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
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActionMsg({ text: '', type: '' });
                              setSelectedOrder(ord);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          {ord.paymentStatus === 'Success' && ord.orderStatus === 'On Process' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionMsg({ text: '', type: '' });
                                setShipOrderTarget(ord);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              <Truck className="h-3.5 w-3.5" /> Ship
                            </button>
                          )}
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

      {/* Order Detail Modal */}
      <dialog
        ref={detailDialogRef}
        onClose={() => setSelectedOrder(null)}
        aria-labelledby="admin-order-title"
        className="m-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        {selectedOrder && (
          <div className="max-h-[88vh] overflow-y-auto">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h1 id="admin-order-title" className="font-mono text-lg font-bold text-slate-900">
                  {selectedOrder.orderId}
                </h1>
                <p className="text-xs text-slate-500">
                  Payment: {selectedOrder.paymentStatus} • Status: {selectedOrder.orderStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              {/* Action Bar */}
              <div className="flex flex-wrap gap-2 rounded-xl bg-slate-50 p-4">
                {selectedOrder.paymentStatus === 'Failed' &&
                  selectedOrder.orderStatus !== 'Cancelled' && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleApproveFailed(selectedOrder.orderId)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Approve Failed → Success
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleCancelFailed(selectedOrder.orderId)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" /> Mark Failed → Cancelled
                      </button>
                    </>
                  )}

                {selectedOrder.paymentStatus === 'Success' &&
                  selectedOrder.orderStatus === 'On Process' && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setShipOrderTarget(selectedOrder)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Truck className="h-4 w-4" /> Mark as Shipped
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleCancelOnProcess(selectedOrder.orderId)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-4 w-4" /> Cancel Order
                      </button>
                    </>
                  )}

                {selectedOrder.paymentStatus === 'Success' &&
                  selectedOrder.orderStatus !== 'Cancelled' &&
                  selectedOrder.invoice?.invoiceNumber && (
                    <button
                      type="button"
                      onClick={() => downloadInvoice(selectedOrder.orderId)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <FileDown className="h-4 w-4" /> Download PDF Invoice
                    </button>
                  )}
              </div>

              {/* Customer & Addresses */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h2 className="font-bold text-slate-900">Customer & Billing</h2>
                  <p className="mt-1 text-slate-700">{selectedOrder.customerDetails?.name}</p>
                  <p className="text-xs text-slate-500">
                    {selectedOrder.customerDetails?.email} • {selectedOrder.customerDetails?.mobile}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    {selectedOrder.billingAddress?.addressLine}, {selectedOrder.billingAddress?.city},{' '}
                    {selectedOrder.billingAddress?.state} - {selectedOrder.billingAddress?.pinCode}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <h2 className="font-bold text-slate-900">Shipping & Tracking</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    {selectedOrder.shippingAddress?.addressLine},{' '}
                    {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} -{' '}
                    {selectedOrder.shippingAddress?.pinCode}
                  </p>
                  {selectedOrder.shipment?.trackingId && (
                    <div className="mt-2 text-xs text-blue-700">
                      <p>
                        <strong>Tracking ID:</strong> {selectedOrder.shipment.trackingId}
                      </p>
                      <p>
                        <strong>Auto-Deliver At:</strong>{' '}
                        {new Date(selectedOrder.shipment.autoDeliverAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Items */}
              <div>
                <h2 className="font-bold text-slate-900">Items</h2>
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedOrder.items.map((item, idx) => (
                    <li key={idx} className="flex justify-between p-3">
                      <div>
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.colour} / {item.size} × {item.quantity} (Offer {formatRs(item.offerPrice)})
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">{formatRs(item.itemTotal)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-right font-bold text-slate-900">
                  Final Payable: {formatRs(selectedOrder.pricing?.finalPayable)}
                </p>
              </div>

              {/* Admin Action History & Status History */}
              {selectedOrder.adminActionHistory?.length > 0 && (
                <div>
                  <h2 className="font-bold text-slate-900">Admin Action History</h2>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {selectedOrder.adminActionHistory.map((h, i) => (
                      <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                        <strong>{h.action}</strong> by {h.adminEmail} on{' '}
                        {new Date(h.timestamp).toLocaleString('en-IN')} — {h.note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </dialog>

      {/* Shipped Popup Modal (Section 12.2) */}
      <dialog
        ref={shipDialogRef}
        onClose={() => setShipOrderTarget(null)}
        aria-labelledby="ship-modal-title"
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h1 id="ship-modal-title" className="text-lg font-bold text-slate-900">
            Update Shipment Details
          </h1>
          <button
            type="button"
            onClick={() => setShipOrderTarget(null)}
            aria-label="Close shipment popup"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleShipSubmit} className="space-y-4 p-6">
          <p className="text-xs text-slate-600">
            Order: <strong className="font-mono text-slate-900">{shipOrderTarget?.orderId}</strong>
          </p>
          <div>
            <label htmlFor="ship-tracking-id" className="mb-1 block text-xs font-semibold text-slate-700">
              Shipment Tracking ID *
            </label>
            <input
              id="ship-tracking-id"
              type="text"
              required
              autoFocus
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="e.g. AWB-9876543210"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ship-tracking-link" className="mb-1 block text-xs font-semibold text-slate-700">
              Shipment Tracking Link (URL) *
            </label>
            <input
              id="ship-tracking-link"
              type="url"
              required
              value={trackingLink}
              onChange={(e) => setTrackingLink(e.target.value)}
              placeholder="https://track.example.com/AWB-9876543210"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? 'Saving Shipment...' : 'Save & Mark as Shipped'}
          </button>
        </form>
      </dialog>
    </AdminLayout>
  );
}
