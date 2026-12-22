'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingCart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRs } from '../lib/api';

const COLOUR_MAP = {
  red: '#dc2626',
  blue: '#2563eb',
  black: '#111827',
  charcoal: '#374151',
  'forest green': '#166534',
  sand: '#d6c3a5',
  indigo: '#312e81',
  'washed black': '#27272a',
  crimson: '#b91c1c',
  'slate white': '#f1f5f9',
  tan: '#b45309',
  espresso: '#451a03',
  ivory: '#fefce8',
  'sky blue': '#38bdf8',
  'matte black': '#18181b',
  silver: '#cbd5e1',
  'midnight blue': '#1e3a8a',
};

export default function ProductCard({ product }) {
  const { wishlistIds, toggleWishlist, addToCart, showToast } = useStore();
  const isWishlisted = wishlistIds.includes(product._id);

  const totalStock =
    product.totalStock ??
    (product.variants || []).reduce((sum, v) => sum + (v.stock || 0), 0);
  const discount =
    product.discountPercentage ??
    (product.mrp > product.offerPrice
      ? Math.round(((product.mrp - product.offerPrice) / product.mrp) * 100)
      : 0);

  const firstAvailableVariant = (product.variants || []).find((v) => v.stock > 0);

  const handleQuickAdd = async () => {
    if (!firstAvailableVariant) {
      showToast('This product is currently out of stock.', 'error');
      return;
    }
    try {
      await addToCart({
        product,
        colour: firstAvailableVariant.colour,
        size: firstAvailableVariant.size,
        quantity: 1,
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-lg">
      <div className="relative aspect-[4/5] overflow-hidden bg-gray-100">
        <Link href={`/products/${product._id}`} className="block h-full w-full">
          <img
            src={product.images?.[0] || 'https://placehold.co/600x750?text=Product'}
            alt={product.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Top Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {discount > 0 && (
            <span className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white shadow-sm">
              -{discount}%
            </span>
          )}
          {totalStock === 0 && (
            <span className="rounded-full bg-gray-900/90 px-2.5 py-1 text-[11px] font-semibold text-white">
              Sold Out
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product._id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className="absolute right-3 top-3 rounded-full bg-white/95 p-2 text-gray-700 shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        {/* Hover Quick Add */}
        <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={totalStock <= 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-950/90 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{totalStock > 0 ? 'Quick Add to Cart' : 'Out of Stock'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            {product.category}
          </p>
          <span
            className={`text-[11px] font-semibold ${
              totalStock > 5
                ? 'text-emerald-700'
                : totalStock > 0
                ? 'text-amber-600'
                : 'text-red-600'
            }`}
          >
            {totalStock > 5 ? 'In Stock' : totalStock > 0 ? `Only ${totalStock} left` : 'Out of stock'}
          </span>
        </div>

        <Link
          href={`/products/${product._id}`}
          className="mt-1.5 line-clamp-1 text-sm font-semibold text-gray-900 transition hover:text-indigo-600"
        >
          {product.name}
        </Link>

        {/* Price Row */}
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-base font-extrabold text-gray-900">{formatRs(product.offerPrice)}</span>
          {product.mrp > product.offerPrice && (
            <span className="text-xs text-gray-400 line-through">{formatRs(product.mrp)}</span>
          )}
        </div>

        {/* Colour Swatches & Sizes */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
          <div className="flex items-center gap-1.5">
            {(product.colours || []).slice(0, 4).map((col) => {
              const hex = COLOUR_MAP[col.toLowerCase()];
              return hex ? (
                <span
                  key={col}
                  title={col}
                  style={{ backgroundColor: hex }}
                  className="h-3.5 w-3.5 rounded-full border border-gray-300 shadow-inner"
                />
              ) : (
                <span
                  key={col}
                  className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700"
                >
                  {col}
                </span>
              );
            })}
            {(product.colours || []).length > 4 && (
              <span className="text-[10px] text-gray-500">+{product.colours.length - 4}</span>
            )}
          </div>

          <span className="truncate text-[11px] font-medium text-gray-500">
            {(product.sizes || []).slice(0, 3).join(' · ')}
            {(product.sizes || []).length > 3 ? ' +' : ''}
          </span>
        </div>
      </div>
    </article>
  );
}
