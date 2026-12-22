'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileDown, Truck, ExternalLink } from 'lucide-react';
import UserDashboardLayout from '../../../../components/UserDashboardLayout';
import { userFetch, formatRs, getUserToken } from '../../../../lib/api';
import { useStore } from '../../../../context/StoreContext';

export default function UserOrderDetailsPage() {
  const { orderId } = useParams();
  const { user, showToast } = useStore();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  const loadOrder = useCallback(() => {
    if (!user || !orderId) return;
    userFetch(`/api/orders/my-orders/${orderId}`)
      .then((d) => setOrder(d.order))
      .catch((err) => setError(err.message));
  }, [user, orderId]);

  useEffect(() => {
    loadOrder();
    const timer = setInterval(loadOrder, 5000);
    return () => clearInterval(timer);
  }, [loadOrder]);

  const downloadInvoice = async () => {
    try {
      const token = getUserToken();
      const res = await fetch(`/api/orders/my-orders/${orderId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Invoice unavailable');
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
      <div className="space-y-6">
        <Link
          href="/user/orders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Orders
        </Link>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            Loading order details...
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-6">
              <div>
                <h1 className="font-mono text-xl font-bold text-gray-900">{order.orderId}</h1>
                <p className="mt-1 text-xs text-gray-500">
                  Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-800">
                  Payment: {order.paymentStatus}
                </span>
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
                  Status: {order.orderStatus}
                </span>
                {order.paymentStatus === 'Success' &&
                  order.orderStatus !== 'Cancelled' &&
                  order.invoice?.invoiceNumber && (
                    <button
                      type="button"
                      onClick={downloadInvoice}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <FileDown className="h-4 w-4" /> Download Invoice PDF
                    </button>
                  )}
              </div>
            </div>

            {/* Shipment Tracking */}
            {order.shipment?.trackingId && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
                <h2 className="flex items-center gap-2 text-sm font-bold text-blue-900">
                  <Truck className="h-4 w-4" /> Shipment Tracking
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-6 text-sm text-blue-900">
                  <p>
                    <strong>Tracking ID:</strong>{' '}
                    <span className="font-mono">{order.shipment.trackingId}</span>
                  </p>
                  <a
                    href={order.shipment.trackingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    Track Shipment <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {/* Items */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-base font-bold text-gray-900">Ordered Products</h2>
              <ul className="mt-4 divide-y divide-gray-100">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={item.image || 'https://placehold.co/64x64?text=Item'}
                        alt={item.name}
                        className="h-14 w-14 rounded-lg border border-gray-100 object-cover"
                      />
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{item.name}</p>
                        <p className="text-xs text-gray-500">
                          {item.colour} / {item.size} • Qty: {item.quantity}
                        </p>
                        <p className="text-xs text-gray-500">
                          MRP: {formatRs(item.mrp)} • Offer: {formatRs(item.offerPrice)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-gray-900">{formatRs(item.itemTotal)}</p>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-1.5 border-t border-gray-200 pt-4 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>{formatRs(order.pricing.subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>GST / Tax</span>
                  <span>{formatRs(order.pricing.taxTotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping</span>
                  <span>{formatRs(order.pricing.shippingCharges)}</span>
                </div>
                <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold text-gray-900">
                  <span>Total Payable</span>
                  <span>{formatRs(order.pricing.finalPayable)}</span>
                </div>
              </div>
            </div>

            {/* Addresses & GST */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm">
                <h2 className="font-bold text-gray-900">Billing Address</h2>
                <p className="mt-2 text-gray-700">
                  {order.billingAddress.addressLine}, {order.billingAddress.city},{' '}
                  {order.billingAddress.state} - {order.billingAddress.pinCode},{' '}
                  {order.billingAddress.country}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm">
                <h2 className="font-bold text-gray-900">Shipping Address</h2>
                <p className="mt-2 text-gray-700">
                  {order.shippingAddress.addressLine}, {order.shippingAddress.city},{' '}
                  {order.shippingAddress.state} - {order.shippingAddress.pinCode},{' '}
                  {order.shippingAddress.country}
                </p>
              </div>
            </div>

            {order.gstDetails?.hasGst && (
              <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm">
                <h2 className="font-bold text-gray-900">GST Details</h2>
                <p className="mt-2 text-gray-700">
                  <strong>Business:</strong> {order.gstDetails.businessName} •{' '}
                  <strong>GSTIN:</strong> <span className="font-mono">{order.gstDetails.gstin}</span>
                </p>
                <p className="text-gray-600">
                  {order.gstDetails.businessAddress}, {order.gstDetails.state}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
}
