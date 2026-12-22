'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Truck,
  ShieldCheck,
  FileText,
  Sparkles,
  Clock,
  Tag,
  Heart,
  Package,
} from 'lucide-react';
import CustomerLayout from '../components/CustomerLayout';
import ProductCard from '../components/ProductCard';
import { apiFetch, formatRs } from '../lib/api';
import AOS from 'aos';

function ProductSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="aspect-[4/5] animate-pulse bg-gray-200" />
      <div className="space-y-2.5 p-4">
        <div className="h-3 w-16 animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" />
      </div>
    </div>
  );
}

export default function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [offers, setOffers] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/products?featured=true'),
      apiFetch('/api/products?sort=latest'),
      apiFetch('/api/products?offers=true'),
    ])
      .then(([featRes, latestRes, offersRes]) => {
        setFeatured((featRes.products || []).slice(0, 4));
        setLatest((latestRes.products || []).slice(0, 4));
        setOffers((offersRes.products || []).slice(0, 4));
        setAllProducts(latestRes.products || []);
      })
      .catch(() => {})
      .finally(() => {
        setLoading(false);
        setTimeout(() => AOS.refresh(), 50);
      });
  }, []);

  // Derive category cards with live thumbnail & product count
  const categoryCards = useMemo(() => {
    const map = new Map();
    for (const p of allProducts) {
      if (!map.has(p.category)) {
        map.set(p.category, {
          name: p.category,
          count: 1,
          image: p.images?.[0] || 'https://placehold.co/400x400?text=Shop',
        });
      } else {
        map.get(p.category).count += 1;
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [allProducts]);

  const heroPrimary = featured[0] || allProducts[0];
  const heroSecondary = featured[1] || allProducts[1];
  const heroTertiary = featured[3] || allProducts[2];

  const maxDiscount = useMemo(() => {
    if (!offers.length) return 35;
    return Math.max(
      ...offers.map((p) =>
        p.mrp > p.offerPrice ? Math.round(((p.mrp - p.offerPrice) / p.mrp) * 100) : 0
      )
    );
  }, [offers]);

  return (
    <CustomerLayout>
      {/* Top Announcement Bar */}
      <div className="bg-gray-950 px-4 py-2 text-center text-xs font-medium tracking-wide text-gray-200">
        Free shipping on orders above ₹999 &nbsp;•&nbsp; Instant PDF GST Invoices &nbsp;•&nbsp; Up to{' '}
        <span className="font-bold text-amber-300">{maxDiscount}% OFF</span> Season Deals
      </div>

      {/* Editorial Split Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-stone-50 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-20">
          {/* Left Copy */}
          <div className="lg:col-span-6" data-aos="fade-right">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" /> New Season Drop 2026
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-gray-950 sm:text-5xl lg:text-6xl">
              Everyday Essentials,{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Elevated.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-gray-600">
              Discover curated heavyweight tees, tailored layers, sneakers, and daily carry with
              real-time colour &amp; size inventory, fast OTP sign-in, and automated delivery updates.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-full bg-gray-950 px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-600"
              >
                Shop Collection <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/products?offers=true"
                className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-7 py-3.5 text-sm font-semibold text-gray-900 transition hover:border-gray-900"
              >
                View Offers
              </Link>
            </div>

            {/* Clean inline highlights */}
            <div className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-gray-200 pt-6">
              <div>
                <p className="text-2xl font-extrabold text-gray-950">
                  {allProducts.length > 0 ? `${allProducts.length}+` : '8+'}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">Curated Styles</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-gray-950">
                  {categoryCards.length > 0 ? categoryCards.length : '6'}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">Categories</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-gray-950">Live</p>
                <p className="mt-0.5 text-xs text-gray-500">Variant Stock</p>
              </div>
            </div>
          </div>

          {/* Right Lookbook Collage */}
          <div className="grid grid-cols-12 gap-4 lg:col-span-6" data-aos="fade-left" data-aos-delay="120">
            <div className="col-span-7">
              <Link
                href={heroPrimary ? `/products/${heroPrimary._id}` : '/products'}
                className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-gray-100 shadow-md"
              >
                <img
                  src={
                    heroPrimary?.images?.[0] ||
                    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80'
                  }
                  alt={heroPrimary?.name || 'Featured collection'}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-5 text-white">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                    Bestseller
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-base font-bold">
                    {heroPrimary?.name || 'Essential Heavyweight Cotton Tee'}
                  </p>
                  {heroPrimary && (
                    <p className="mt-0.5 text-sm font-semibold text-white/90">
                      {formatRs(heroPrimary.offerPrice)}
                    </p>
                  )}
                </div>
              </Link>
            </div>

            <div className="col-span-5 flex flex-col gap-4">
              <Link
                href={heroSecondary ? `/products/${heroSecondary._id}` : '/products'}
                className="group relative block flex-1 overflow-hidden rounded-3xl bg-gray-100 shadow-md"
              >
                <img
                  src={
                    heroSecondary?.images?.[0] ||
                    'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80'
                  }
                  alt={heroSecondary?.name || 'Hoodies'}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-4 text-white">
                  <p className="line-clamp-1 text-xs font-bold">
                    {heroSecondary?.name || 'Urban Fleece Hoodie'}
                  </p>
                </div>
              </Link>

              <Link
                href={heroTertiary ? `/products/${heroTertiary._id}` : '/products'}
                className="group relative block flex-1 overflow-hidden rounded-3xl bg-gray-100 shadow-md"
              >
                <img
                  src={
                    heroTertiary?.images?.[0] ||
                    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80'
                  }
                  alt={heroTertiary?.name || 'Footwear'}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-4 text-white">
                  <p className="line-clamp-1 text-xs font-bold">
                    {heroTertiary?.name || 'AeroStride Sneakers'}
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Service / Trust Strip */}
      <section className="border-y border-gray-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-7 sm:px-6 lg:grid-cols-4" data-aos="fade-up">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">Free Shipping</p>
              <p className="text-xs text-gray-500">On orders above ₹999</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">Email OTP Security</p>
              <p className="text-xs text-gray-500">Passwordless sign-in</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">GST PDF Invoices</p>
              <p className="text-xs text-gray-500">Instant download anytime</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">Live Order Tracking</p>
              <p className="text-xs text-gray-500">Automated delivery updates</p>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category Cards */}
      {categoryCards.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <div className="flex items-end justify-between gap-4" data-aos="fade-up">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Explore Catalog
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-950 sm:text-3xl">
                Shop by Category
              </h2>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-indigo-600"
            >
              All products <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categoryCards.map((cat, idx) => (
              <Link
                key={cat.name}
                href={`/products?category=${encodeURIComponent(cat.name)}`}
                data-aos="fade-up"
                data-aos-delay={Math.min(idx * 60, 360)}
                className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-square overflow-hidden bg-gray-100">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                  />
                </div>
                <div className="p-3 text-center">
                  <p className="truncate text-sm font-bold text-gray-900 group-hover:text-indigo-600">
                    {cat.name}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {cat.count} {cat.count === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-end justify-between gap-4" data-aos="fade-up">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-indigo-600">
              <Sparkles className="h-3.5 w-3.5" /> Handpicked
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-950 sm:text-3xl">
              Featured Products
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-indigo-600"
          >
            Browse all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductSkeleton key={i} />)
            : featured.map((p, i) => (
                <div key={p._id} data-aos="fade-up" data-aos-delay={i * 70}>
                  <ProductCard product={p} />
                </div>
              ))}
        </div>
      </section>

      {/* Mid-Page Promotional Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div
          data-aos="zoom-in"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-gray-950 via-indigo-950 to-slate-900 text-white shadow-xl"
        >
          <div className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30">
                <Tag className="h-3.5 w-3.5" /> Limited Time Offers
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Save up to {maxDiscount}% on Season Favorites
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-gray-300">
                Grab best-selling apparel, footwear, and accessories before popular colour and size
                variants sell out. Stock updates live in your cart.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/products?offers=true"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-gray-950 transition hover:bg-amber-300"
                >
                  Shop Offers Now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="hidden lg:col-span-5 lg:grid lg:grid-cols-2 lg:gap-3">
              {offers.slice(0, 2).map((p) => (
                <Link
                  key={p._id}
                  href={`/products/${p._id}`}
                  className="group overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 backdrop-blur transition hover:bg-white/10"
                >
                  <img
                    src={p.images?.[0]}
                    alt={p.name}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                  <p className="mt-2 truncate px-1 text-xs font-semibold text-white">{p.name}</p>
                  <p className="px-1 pb-1 text-xs font-bold text-amber-300">
                    {formatRs(p.offerPrice)}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Arrivals */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-end justify-between gap-4" data-aos="fade-up">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-600">
              <Clock className="h-3.5 w-3.5" /> Just In
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-950 sm:text-3xl">
              Latest Arrivals
            </h2>
          </div>
          <Link
            href="/products?sort=latest"
            className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-indigo-600"
          >
            See latest <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductSkeleton key={i} />)
            : latest.map((p, i) => (
                <div key={p._id} data-aos="fade-up" data-aos-delay={i * 70}>
                  <ProductCard product={p} />
                </div>
              ))}
        </div>
      </section>

      {/* Offers */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="flex items-end justify-between gap-4" data-aos="fade-up">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-rose-600">
              <Tag className="h-3.5 w-3.5" /> Value Picks
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-950 sm:text-3xl">
              Best Offers &amp; Deals
            </h2>
          </div>
          <Link
            href="/products?offers=true"
            className="inline-flex items-center gap-1 text-sm font-semibold text-gray-900 hover:text-indigo-600"
          >
            All offers <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <ProductSkeleton key={i} />)
            : offers.map((p, i) => (
                <div key={p._id} data-aos="fade-up" data-aos-delay={i * 70}>
                  <ProductCard product={p} />
                </div>
              ))}
        </div>
      </section>

      {/* Quick Account CTA Strip */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2" data-aos="fade-up">
          <Link
            href="/user/orders"
            className="group flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-md"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Package className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Track Orders &amp; Invoices</h3>
                <p className="text-xs text-gray-500">View live status and download PDF bills</p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-gray-400 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
          </Link>

          <Link
            href="/user/wishlist"
            className="group flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-rose-300 hover:shadow-md"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <Heart className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Your Saved Wishlist</h3>
                <p className="text-xs text-gray-500">Check live prices and move items to cart</p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-gray-400 transition group-hover:translate-x-1 group-hover:text-rose-600" />
          </Link>
        </div>
      </section>
    </CustomerLayout>
  );
}
