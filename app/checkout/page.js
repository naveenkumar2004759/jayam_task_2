'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  CreditCard,
  FileText,
  ArrowRight,
} from 'lucide-react';
import CustomerLayout from '../../components/CustomerLayout';
import { useStore } from '../../context/StoreContext';
import { userFetch, formatRs, getUserToken } from '../../lib/api';

const EMPTY_ADDRESS = {
  addressLine: '',
  city: '',
  state: '',
  country: 'India',
  pinCode: '',
};

export default function CheckoutPage() {
  const { user, authLoading, cart, refreshCart, setLoginModalOpen, showToast } = useStore();

  const [customerDetails, setCustomerDetails] = useState({
    name: '',
    email: '',
    mobile: '',
  });
  const [shippingAddress, setShippingAddress] = useState({ ...EMPTY_ADDRESS });
  const [billingAddress, setBillingAddress] = useState({ ...EMPTY_ADDRESS });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [gstDetails, setGstDetails] = useState({
    hasGst: false,
    businessName: '',
    gstin: '',
    businessAddress: '',
    state: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [orderResult, setOrderResult] = useState(null); // { paymentStatus, order }

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    if (!user) return;
    setCustomerDetails({
      name: user.name || '',
      email: user.email || '',
      mobile: user.mobile || '',
    });
    if (user.shippingAddress?.addressLine) {
      setShippingAddress({ ...EMPTY_ADDRESS, ...user.shippingAddress });
    }
    if (user.billingAddress?.addressLine) {
      setBillingAddress({ ...EMPTY_ADDRESS, ...user.billingAddress });
    }
    if (user.gstDetails?.enabled) {
      setGstDetails({
        hasGst: true,
        businessName: user.gstDetails.businessName || '',
        gstin: user.gstDetails.gstin || '',
        businessAddress: user.gstDetails.businessAddress || '',
        state: user.gstDetails.state || '',
      });
    }
  }, [user]);

  const handleCheckout = async (paymentSimulation) => {
    setError('');
    setSubmitting(true);
    try {
      const data = await userFetch('/api/orders/checkout', {
        method: 'POST',
        body: {
          customerDetails,
          shippingAddress,
          billingAddress: sameAsShipping ? shippingAddress : billingAddress,
          sameAsShipping,
          gstDetails,
          paymentSimulation,
        },
      });
      setOrderResult({ paymentStatus: data.paymentStatus, order: data.order });
      await refreshCart();
    } catch (err) {
      setError(err.message);
      await refreshCart(); // Reflect latest stock on frontend immediately
    } finally {
      setSubmitting(false);
    }
  };

  const downloadInvoice = async (orderId) => {
    try {
      const token = getUserToken();
      const res = await fetch(`/api/orders/my-orders/${orderId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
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
      showToast(err.message, 'error');
    }
  };

  if (authLoading) {
    return (
      <CustomerLayout>
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-gray-500">
          Loading checkout...
        </div>
      </CustomerLayout>
    );
  }

  if (!user) {
    return (
      <CustomerLayout>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Sign in to Checkout</h1>
          <p className="mt-2 text-sm text-gray-600">
            Please verify your email via OTP before placing an order.
          </p>
          <button
            type="button"
            onClick={() => setLoginModalOpen(true)}
            className="mt-6 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Sign In with Email OTP
          </button>
        </div>
      </CustomerLayout>
    );
  }

  if (orderResult) {
    const isSuccess = orderResult.paymentStatus === 'Success';
    return (
      <CustomerLayout>
        <div className="mx-auto max-w-2xl px-4 py-14">
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xs">
            {isSuccess ? (
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            ) : (
              <XCircle className="mx-auto h-14 w-14 text-red-600" />
            )}

            <h1 className="mt-4 text-2xl font-extrabold text-gray-900">
              {isSuccess ? 'Order Placed Successfully!' : 'Payment Failed'}
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              {isSuccess
                ? `Your order ${orderResult.order.orderId} is now On Process. A confirmation email has been sent.`
                : `Your payment simulation for order ${orderResult.order.orderId} failed. No stock was deducted and no invoice was generated.`}
            </p>

            <div className="mt-6 rounded-xl bg-gray-50 p-4 text-left text-sm">
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Order ID</span>
                <span className="font-mono font-bold text-gray-900">{orderResult.order.orderId}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Payment Status</span>
                <span className={`font-semibold ${isSuccess ? 'text-emerald-700' : 'text-red-600'}`}>
                  {orderResult.order.paymentStatus}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Order Status</span>
                <span className="font-semibold text-gray-900">{orderResult.order.orderStatus}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Amount</span>
                <span className="font-bold text-gray-900">
                  {formatRs(orderResult.order.pricing?.finalPayable)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {isSuccess && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadInvoice(orderResult.order.orderId)}
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    <FileText className="h-4 w-4" /> Download Invoice PDF
                  </button>
                  <Link
                    href="/user/orders"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    View in My Orders <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
              {!isSuccess && (
                <button
                  type="button"
                  onClick={() => setOrderResult(null)}
                  className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Retry Checkout
                </button>
              )}
            </div>
          </div>
        </div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-gray-900">Checkout</h1>
        <p className="mt-1 text-sm text-gray-600">
          Complete your shipping, billing, and optional GST details. Final amounts and stock are validated on the backend.
        </p>

        {(error || cart.hasStockIssues) && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Stock / Checkout Validation Alert</p>
              <p>{error || 'One or more items in your cart are out of stock. Please update your cart.'}</p>
            </div>
          </div>
        )}

        {cart.items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <p className="font-semibold text-gray-800">Your cart is empty.</p>
            <Link href="/products" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              Browse Products →
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-3">
            {/* Left: Forms */}
            <form
              onSubmit={(e) => e.preventDefault()}
              className="space-y-6 lg:col-span-2"
            >
              {/* Customer Details */}
              <section className="rounded-2xl border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">1. Customer Details</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="cust-name" className="mb-1 block text-xs font-semibold text-gray-700">
                      Customer Name *
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={customerDetails.name}
                      onChange={(e) => setCustomerDetails((d) => ({ ...d, name: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-email" className="mb-1 block text-xs font-semibold text-gray-700">
                      Email Address *
                    </label>
                    <input
                      id="cust-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={customerDetails.email}
                      onChange={(e) => setCustomerDetails((d) => ({ ...d, email: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-mobile" className="mb-1 block text-xs font-semibold text-gray-700">
                      Mobile Number *
                    </label>
                    <input
                      id="cust-mobile"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={customerDetails.mobile}
                      onChange={(e) => setCustomerDetails((d) => ({ ...d, mobile: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </section>

              {/* Shipping Address */}
              <section className="rounded-2xl border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">2. Shipping Address</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="ship-line" className="mb-1 block text-xs font-semibold text-gray-700">
                      Street / Shipping Address *
                    </label>
                    <input
                      id="ship-line"
                      type="text"
                      required
                      autoComplete="shipping street-address"
                      value={shippingAddress.addressLine}
                      onChange={(e) => setShippingAddress((a) => ({ ...a, addressLine: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-city" className="mb-1 block text-xs font-semibold text-gray-700">
                      City *
                    </label>
                    <input
                      id="ship-city"
                      type="text"
                      required
                      value={shippingAddress.city}
                      onChange={(e) => setShippingAddress((a) => ({ ...a, city: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-state" className="mb-1 block text-xs font-semibold text-gray-700">
                      State *
                    </label>
                    <input
                      id="ship-state"
                      type="text"
                      required
                      value={shippingAddress.state}
                      onChange={(e) => setShippingAddress((a) => ({ ...a, state: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-country" className="mb-1 block text-xs font-semibold text-gray-700">
                      Country *
                    </label>
                    <input
                      id="ship-country"
                      type="text"
                      required
                      value={shippingAddress.country}
                      onChange={(e) => setShippingAddress((a) => ({ ...a, country: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ship-pin" className="mb-1 block text-xs font-semibold text-gray-700">
                      PIN Code *
                    </label>
                    <input
                      id="ship-pin"
                      type="text"
                      inputMode="numeric"
                      required
                      value={shippingAddress.pinCode}
                      onChange={(e) => setShippingAddress((a) => ({ ...a, pinCode: e.target.value }))}
                      className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </section>

              {/* Billing Address */}
              <section className="rounded-2xl border border-gray-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">3. Billing Address</h2>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={sameAsShipping}
                      onChange={(e) => setSameAsShipping(e.target.checked)}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    Same as shipping address
                  </label>
                </div>

                {!sameAsShipping && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="bill-line" className="mb-1 block text-xs font-semibold text-gray-700">
                        Billing Address *
                      </label>
                      <input
                        id="bill-line"
                        type="text"
                        required
                        value={billingAddress.addressLine}
                        onChange={(e) => setBillingAddress((a) => ({ ...a, addressLine: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="bill-city" className="mb-1 block text-xs font-semibold text-gray-700">
                        City *
                      </label>
                      <input
                        id="bill-city"
                        type="text"
                        required
                        value={billingAddress.city}
                        onChange={(e) => setBillingAddress((a) => ({ ...a, city: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="bill-state" className="mb-1 block text-xs font-semibold text-gray-700">
                        State *
                      </label>
                      <input
                        id="bill-state"
                        type="text"
                        required
                        value={billingAddress.state}
                        onChange={(e) => setBillingAddress((a) => ({ ...a, state: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="bill-country" className="mb-1 block text-xs font-semibold text-gray-700">
                        Country *
                      </label>
                      <input
                        id="bill-country"
                        type="text"
                        required
                        value={billingAddress.country}
                        onChange={(e) => setBillingAddress((a) => ({ ...a, country: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="bill-pin" className="mb-1 block text-xs font-semibold text-gray-700">
                        PIN Code *
                      </label>
                      <input
                        id="bill-pin"
                        type="text"
                        inputMode="numeric"
                        required
                        value={billingAddress.pinCode}
                        onChange={(e) => setBillingAddress((a) => ({ ...a, pinCode: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* Optional GST Details */}
              <section className="rounded-2xl border border-gray-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">4. GST Details (Optional)</h2>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={gstDetails.hasGst}
                      onChange={(e) => setGstDetails((g) => ({ ...g, hasGst: e.target.checked }))}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    Claim GST Invoice
                  </label>
                </div>

                {gstDetails.hasGst && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="gst-biz" className="mb-1 block text-xs font-semibold text-gray-700">
                        Registered Business Name *
                      </label>
                      <input
                        id="gst-biz"
                        type="text"
                        value={gstDetails.businessName}
                        onChange={(e) => setGstDetails((g) => ({ ...g, businessName: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="gst-num" className="mb-1 block text-xs font-semibold text-gray-700">
                        GSTIN (15 characters) *
                      </label>
                      <input
                        id="gst-num"
                        type="text"
                        maxLength={15}
                        placeholder="33AABCR1234F1Z5"
                        value={gstDetails.gstin}
                        onChange={(e) =>
                          setGstDetails((g) => ({ ...g, gstin: e.target.value.toUpperCase() }))
                        }
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono text-sm uppercase"
                      />
                    </div>
                    <div>
                      <label htmlFor="gst-addr" className="mb-1 block text-xs font-semibold text-gray-700">
                        Business Address *
                      </label>
                      <input
                        id="gst-addr"
                        type="text"
                        value={gstDetails.businessAddress}
                        onChange={(e) => setGstDetails((g) => ({ ...g, businessAddress: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="gst-state" className="mb-1 block text-xs font-semibold text-gray-700">
                        Registered State *
                      </label>
                      <input
                        id="gst-state"
                        type="text"
                        value={gstDetails.state}
                        onChange={(e) => setGstDetails((g) => ({ ...g, state: e.target.value }))}
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </section>
            </form>

            {/* Right: Order Summary & Payment Simulation */}
            <aside className="space-y-4 lg:self-start">
              <div className="rounded-2xl border border-gray-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-gray-900">Order Summary</h2>
                <ul className="mt-4 divide-y divide-gray-100">
                  {cart.items.map((item) => (
                    <li key={`${item._id}-${item.colour}-${item.size}`} className="py-3 text-sm">
                      <div className="flex justify-between gap-2 font-medium text-gray-900">
                        <span>
                          {item.name} × {item.quantity}
                        </span>
                        <span>{formatRs(item.offerPrice * item.quantity)}</span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {item.colour} / {item.size} • MRP {formatRs(item.mrp)} • Offer {formatRs(item.offerPrice)}
                      </p>
                      {item.stockIssue && (
                        <p className="mt-1 text-xs font-semibold text-red-600">{item.stockIssue}</p>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-gray-200 pt-4 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatRs(cart.pricing.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>GST / Tax</span>
                    <span>{formatRs(cart.pricing.taxTotal)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Shipping Charges</span>
                    <span>
                      {cart.pricing.shippingCharges === 0
                        ? 'Free'
                        : formatRs(cart.pricing.shippingCharges)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900">
                    <span>Final Payable</span>
                    <span>{formatRs(cart.pricing.finalPayable)}</span>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5 border-t border-gray-200 pt-5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <CreditCard className="h-4 w-4" /> Complete Order — Payment Simulation
                  </p>
                  <button
                    type="button"
                    disabled={submitting || cart.hasStockIssues}
                    onClick={() => handleCheckout('success')}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    {submitting ? 'Processing...' : 'Simulate Payment Success'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || cart.hasStockIssues}
                    onClick={() => handleCheckout('failed')}
                    className="w-full rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? 'Processing...' : 'Simulate Payment Failed'}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
