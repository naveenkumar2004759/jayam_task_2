'use client';

import React, { useEffect, useState } from 'react';
import UserDashboardLayout from '../../../components/UserDashboardLayout';
import { userFetch } from '../../../lib/api';
import { useStore } from '../../../context/StoreContext';

export default function UserProfilePage() {
  const { user, loadUserSession, showToast } = useStore();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [billingAddress, setBillingAddress] = useState({
    addressLine: '',
    city: '',
    state: '',
    country: 'India',
    pinCode: '',
  });
  const [shippingAddress, setShippingAddress] = useState({
    addressLine: '',
    city: '',
    state: '',
    country: 'India',
    pinCode: '',
  });
  const [gstDetails, setGstDetails] = useState({
    enabled: false,
    businessName: '',
    gstin: '',
    businessAddress: '',
    state: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setMobile(user.mobile || '');
    if (user.billingAddress) setBillingAddress((b) => ({ ...b, ...user.billingAddress }));
    if (user.shippingAddress) setShippingAddress((s) => ({ ...s, ...user.shippingAddress }));
    if (user.gstDetails) setGstDetails((g) => ({ ...g, ...user.gstDetails }));
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await userFetch('/api/auth/profile', {
        method: 'PUT',
        body: { name, mobile, billingAddress, shippingAddress, gstDetails },
      });
      await loadUserSession();
      showToast('Profile & addresses saved!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UserDashboardLayout>
      <form onSubmit={handleSave} className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Profile & Saved Addresses</h1>
          <p className="text-sm text-gray-600">
            Manage your contact information, billing/shipping addresses, and GST details.
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <h2 className="text-base font-bold text-gray-900">Basic Information</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-semibold text-gray-700">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="mb-1 block text-xs font-semibold text-gray-700">
                Registered Email (Read-only)
              </label>
              <input
                id="prof-email"
                type="email"
                readOnly
                value={user?.email || ''}
                className="w-full rounded-xl border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-600"
              />
            </div>
            <div>
              <label htmlFor="prof-mobile" className="mb-1 block text-xs font-semibold text-gray-700">
                Mobile Number
              </label>
              <input
                id="prof-mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-base font-bold text-gray-900">Billing Address</h2>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Address line"
                value={billingAddress.addressLine}
                onChange={(e) => setBillingAddress((b) => ({ ...b, addressLine: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="City"
                  value={billingAddress.city}
                  onChange={(e) => setBillingAddress((b) => ({ ...b, city: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="State"
                  value={billingAddress.state}
                  onChange={(e) => setBillingAddress((b) => ({ ...b, state: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Country"
                  value={billingAddress.country}
                  onChange={(e) => setBillingAddress((b) => ({ ...b, country: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="PIN Code"
                  value={billingAddress.pinCode}
                  onChange={(e) => setBillingAddress((b) => ({ ...b, pinCode: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-base font-bold text-gray-900">Shipping Address</h2>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Address line"
                value={shippingAddress.addressLine}
                onChange={(e) => setShippingAddress((s) => ({ ...s, addressLine: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="City"
                  value={shippingAddress.city}
                  onChange={(e) => setShippingAddress((s) => ({ ...s, city: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="State"
                  value={shippingAddress.state}
                  onChange={(e) => setShippingAddress((s) => ({ ...s, state: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Country"
                  value={shippingAddress.country}
                  onChange={(e) => setShippingAddress((s) => ({ ...s, country: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="PIN Code"
                  value={shippingAddress.pinCode}
                  onChange={(e) => setShippingAddress((s) => ({ ...s, pinCode: e.target.value }))}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">GST Information</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={gstDetails.enabled}
                onChange={(e) => setGstDetails((g) => ({ ...g, enabled: e.target.checked }))}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              Enable default GST details
            </label>
          </div>
          {gstDetails.enabled && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Business Name"
                value={gstDetails.businessName}
                onChange={(e) => setGstDetails((g) => ({ ...g, businessName: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="GSTIN"
                value={gstDetails.gstin}
                onChange={(e) =>
                  setGstDetails((g) => ({ ...g, gstin: e.target.value.toUpperCase() }))
                }
                className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono text-sm uppercase"
              />
              <input
                type="text"
                placeholder="Business Address"
                value={gstDetails.businessAddress}
                onChange={(e) => setGstDetails((g) => ({ ...g, businessAddress: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Registered State"
                value={gstDetails.state}
                onChange={(e) => setGstDetails((g) => ({ ...g, state: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </UserDashboardLayout>
  );
}
