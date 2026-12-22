'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout';
import { adminFetch } from '../../../lib/api';

export default function AdminConfigPage() {
  const [config, setConfig] = useState({
    maxInvalidOtpAttempts: 3,
    loginLockoutDurationMinutes: 10,
    otpExpiryMinutes: 5,
    autoDeliveryDuration: 2,
    autoDeliveryTimeUnit: 'Days',
    shippingCharge: 49,
    freeShippingThreshold: 999,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });

  useEffect(() => {
    adminFetch('/api/admin/config')
      .then((d) => {
        if (d.config) setConfig((prev) => ({ ...prev, ...d.config }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg({ text: '', type: '' });
    setSaving(true);
    try {
      const d = await adminFetch('/api/admin/config', {
        method: 'PUT',
        body: {
          maxInvalidOtpAttempts: Number(config.maxInvalidOtpAttempts),
          loginLockoutDurationMinutes: Number(config.loginLockoutDurationMinutes),
          otpExpiryMinutes: Number(config.otpExpiryMinutes),
          autoDeliveryDuration: Number(config.autoDeliveryDuration),
          autoDeliveryTimeUnit: config.autoDeliveryTimeUnit,
          shippingCharge: Number(config.shippingCharge),
          freeShippingThreshold: Number(config.freeShippingThreshold),
        },
      });
      setConfig((prev) => ({ ...prev, ...d.config }));
      setMsg({ text: 'Configuration saved in MongoDB and applied immediately.', type: 'success' });
    } catch (err) {
      setMsg({ text: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">System Configuration Settings</h1>
          <p className="text-sm text-slate-600">
            Configure OTP security limits, automatic delivery scheduler timing, and shipping charges.
          </p>
        </div>

        {msg.text && (
          <div
            role="status"
            className={`rounded-xl border p-3.5 text-sm font-medium ${
              msg.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {msg.text}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading configuration...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
            <section className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">Authentication & OTP Security</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="cfg-max-otp" className="mb-1 block text-xs font-semibold text-slate-700">
                    Max Invalid OTP Attempts
                  </label>
                  <input
                    id="cfg-max-otp"
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={config.maxInvalidOtpAttempts}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, maxInvalidOtpAttempts: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-lockout" className="mb-1 block text-xs font-semibold text-slate-700">
                    Login Lockout Duration (Minutes)
                  </label>
                  <input
                    id="cfg-lockout"
                    type="number"
                    min={1}
                    max={1440}
                    required
                    value={config.loginLockoutDurationMinutes}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, loginLockoutDurationMinutes: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-expiry" className="mb-1 block text-xs font-semibold text-slate-700">
                    OTP Expiry Duration (Minutes)
                  </label>
                  <input
                    id="cfg-expiry"
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={config.otpExpiryMinutes}
                    onChange={(e) => setConfig((c) => ({ ...c, otpExpiryMinutes: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-base font-bold text-slate-900">
                Automatic Delivery Scheduler (Shipped → Delivered)
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cfg-del-dur" className="mb-1 block text-xs font-semibold text-slate-700">
                    Automatic Delivery Duration
                  </label>
                  <input
                    id="cfg-del-dur"
                    type="number"
                    min={1}
                    required
                    value={config.autoDeliveryDuration}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, autoDeliveryDuration: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-del-unit" className="mb-1 block text-xs font-semibold text-slate-700">
                    Time Unit
                  </label>
                  <select
                    id="cfg-del-unit"
                    value={config.autoDeliveryTimeUnit}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, autoDeliveryTimeUnit: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Seconds">Seconds</option>
                    <option value="Minutes">Minutes</option>
                    <option value="Hours">Hours</option>
                    <option value="Days">Days</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-base font-bold text-slate-900">Shipping Rules</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cfg-ship-fee" className="mb-1 block text-xs font-semibold text-slate-700">
                    Shipping Charge (₹)
                  </label>
                  <input
                    id="cfg-ship-fee"
                    type="number"
                    min={0}
                    required
                    value={config.shippingCharge}
                    onChange={(e) => setConfig((c) => ({ ...c, shippingCharge: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-free-ship" className="mb-1 block text-xs font-semibold text-slate-700">
                    Free Shipping Above (₹)
                  </label>
                  <input
                    id="cfg-free-ship"
                    type="number"
                    min={0}
                    required
                    value={config.freeShippingThreshold}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, freeShippingThreshold: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}
