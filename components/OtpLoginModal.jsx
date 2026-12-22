'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Mail, ShieldCheck, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export default function OtpLoginModal() {
  const { loginModalOpen, setLoginModalOpen, handleLoginSuccess } = useStore();
  const dialogRef = useRef(null);

  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [devHint, setDevHint] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (loginModalOpen && !dialog.open) {
      setError('');
      setInfo('');
      dialog.showModal();
    } else if (!loginModalOpen && dialog.open) {
      dialog.close();
    }
  }, [loginModalOpen]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleClose = () => {
    setLoginModalOpen(false);
  };

  const requestOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/request-otp', {
        method: 'POST',
        body: { email },
      });
      setStep('otp');
      setInfo(data.message);
      setResendCooldown(30);
      if (data.devOtpCode || data.devOtpPreview) {
        setDevHint({ code: data.devOtpCode, preview: data.devOtpPreview });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: { email, otp },
      });
      setStep('email');
      setOtp('');
      setDevHint(null);
      await handleLoginSuccess(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      aria-labelledby="otp-modal-title"
      className="m-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-0 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <h1 id="otp-modal-title" className="text-lg font-semibold text-gray-900">
            Customer Sign In (Email OTP)
          </h1>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close sign in dialog"
          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-6">
        <p className="mb-4 text-sm text-gray-600">
          Passwordless login: enter your email address to receive a 6-digit one-time verification code.
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          >
            {info}
          </div>
        )}

        {devHint && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Dev / Demo Email OTP Preview:</p>
            {devHint.code && (
              <p className="mt-1">
                OTP Code: <span className="font-mono text-sm font-bold">{devHint.code}</span>
              </p>
            )}
            {devHint.preview && (
              <p className="mt-1">
                <a
                  href={devHint.preview}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-amber-700"
                >
                  Open Ethereal Email Preview
                </a>
              </p>
            )}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={requestOtp} className="space-y-4">
            <div>
              <label htmlFor="otp-email" className="mb-1.5 block text-sm font-medium text-gray-800">
                Email address <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
                <input
                  id="otp-email"
                  name="email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-gray-300 py-2.5 pl-10 pr-3 text-base text-gray-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? 'Sending OTP...' : 'Send Verification OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4">
            <div className="flex items-center justify-between text-xs text-gray-600">
              <span>
                Sent to <strong className="text-gray-900">{email}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setOtp('');
                  setError('');
                }}
                className="font-medium text-indigo-600 hover:underline"
              >
                Change email
              </button>
            </div>

            <div>
              <label htmlFor="otp-code" className="mb-1.5 block text-sm font-medium text-gray-800">
                6-digit OTP <span aria-hidden="true" className="text-red-500">*</span>
              </label>
              <input
                id="otp-code"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                autoFocus
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-center font-mono text-lg tracking-widest text-gray-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify & Sign In'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-gray-600">
              <span>Didn&apos;t receive the code?</span>
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={() => requestOtp()}
                className="font-semibold text-indigo-600 hover:underline disabled:text-gray-400"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
