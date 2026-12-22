'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Trash2, Plus, Minus, ShoppingBag, AlertTriangle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRs } from '../lib/api';

export default function SideCartDrawer() {
  const router = useRouter();
  const dialogRef = useRef(null);
  const {
    user,
    cart,
    cartOpen,
    cartLoading,
    closeCart,
    refreshCart,
    updateCartQuantity,
    removeCartItem,
    setLoginModalOpen,
    showToast,
  } = useStore();

  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (cartOpen && !dialog.open) {
      setActionError('');
      dialog.showModal();
    } else if (!cartOpen && dialog.open) {
      dialog.close();
    }
  }, [cartOpen]);

  const handleQtyChange = async (item, nextQty) => {
    setActionError('');
    try {
      await updateCartQuantity(item, nextQty);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleRemove = async (item) => {
    setActionError('');
    try {
      await removeCartItem(item);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleProceedToCheckout = async () => {
    setActionError('');
    // Revalidate live stock before proceeding to checkout
    await refreshCart();
    if (cart.hasStockIssues) {
      setActionError('Some items in your cart are out of stock or exceed available quantity. Please resolve them first.');
      return;
    }
    if (!user) {
      closeCart();
      showToast('Please sign in with Email OTP to complete checkout.', 'info');
      setLoginModalOpen(true);
      return;
    }
    closeCart();
    router.push('/checkout');
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={closeCart}
      aria-labelledby="side-cart-title"
      className="side-drawer"
    >
      <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-indigo-600" />
          <h1 id="side-cart-title" className="text-lg font-semibold text-gray-900">
            Your Shopping Cart ({cart.items.reduce((s, i) => s + i.quantity, 0)})
          </h1>
        </div>
        <button
          type="button"
          onClick={closeCart}
          aria-label="Close shopping cart"
          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {(actionError || cart.hasStockIssues) && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {actionError ||
                'Stock availability changed for one or more items. Please update or remove unavailable items.'}
            </div>
          </div>
        )}

        {cartLoading && cart.items.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-500">Validating cart & live stock...</p>
        ) : cart.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingBag className="mb-3 h-12 w-12 text-gray-300" />
            <p className="font-medium text-gray-800">Your cart is empty</p>
            <p className="mt-1 text-sm text-gray-500">Add products from the store to get started.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {cart.items.map((item) => (
              <li
                key={`${item._id}-${item.colour}-${item.size}`}
                className={`rounded-xl border p-3.5 ${
                  item.isAvailable ? 'border-gray-200 bg-white' : 'border-red-300 bg-red-50/40'
                }`}
              >
                <div className="flex gap-3.5">
                  <img
                    src={item.image || 'https://placehold.co/96x96?text=Item'}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 rounded-lg border border-gray-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-semibold text-gray-900">{item.name}</h2>
                      <button
                        type="button"
                        onClick={() => handleRemove(item)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="mt-0.5 text-xs text-gray-500">
                      Colour: <span className="font-medium text-gray-700">{item.colour}</span> • Size:{' '}
                      <span className="font-medium text-gray-700">{item.size}</span>
                    </p>

                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="font-medium text-gray-900">{formatRs(item.offerPrice)}</span>
                      {item.mrp > item.offerPrice && (
                        <span className="text-gray-400 line-through">{formatRs(item.mrp)}</span>
                      )}
                      <span className="text-gray-400">|</span>
                      <span
                        className={
                          item.availableStock > 0 ? 'text-emerald-700' : 'font-semibold text-red-600'
                        }
                      >
                        {item.availableStock > 0
                          ? `${item.availableStock} in stock`
                          : 'Out of stock'}
                      </span>
                    </div>

                    {item.stockIssue && (
                      <p className="mt-1 text-xs font-medium text-red-600">{item.stockIssue}</p>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-gray-200 bg-gray-50">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-xs font-semibold text-gray-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.quantity + 1)}
                          disabled={!item.isAvailable || item.quantity >= item.availableStock}
                          aria-label="Increase quantity"
                          className="p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-bold text-gray-900">
                        {formatRs(item.offerPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {cart.items.length > 0 && (
        <div className="border-t border-gray-200 bg-gray-50 px-5 py-4">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-semibold text-gray-900">{formatRs(cart.pricing.subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>Estimated GST / Tax</span>
              <span>{formatRs(cart.pricing.taxTotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              <span>Shipping</span>
              <span>
                {cart.pricing.shippingCharges === 0
                  ? 'Free'
                  : formatRs(cart.pricing.shippingCharges)}
              </span>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900">
              <span>Total Payable</span>
              <span>{formatRs(cart.pricing.finalPayable)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleProceedToCheckout}
            disabled={cart.hasStockIssues || cart.items.length === 0}
            className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {cart.hasStockIssues ? 'Resolve Stock Issues to Checkout' : 'Proceed to Checkout'}
          </button>
        </div>
      )}
    </dialog>
  );
}
