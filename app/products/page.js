'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import CustomerLayout from '../../components/CustomerLayout';
import ProductCard from '../../components/ProductCard';
import { apiFetch } from '../../lib/api';

function ProductListingContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ categories: [], colours: [], sizes: [] });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    colour: searchParams.get('colour') || '',
    size: searchParams.get('size') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    sort: searchParams.get('sort') || 'latest',
    offers: searchParams.get('offers') === 'true',
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      search: searchParams.get('search') || '',
      category: searchParams.get('category') || '',
      offers: searchParams.get('offers') === 'true',
      sort: searchParams.get('sort') || prev.sort,
    }));
  }, [searchParams]);

  useEffect(() => {
    apiFetch('/api/products/meta')
      .then((d) => setMeta(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.category) params.set('category', filters.category);
    if (filters.colour) params.set('colour', filters.colour);
    if (filters.size) params.set('size', filters.size);
    if (filters.minPrice) params.set('minPrice', filters.minPrice);
    if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
    if (filters.sort) params.set('sort', filters.sort);
    if (filters.offers) params.set('offers', 'true');

    apiFetch(`/api/products?${params.toString()}`)
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [filters]);

  const resetFilters = () => {
    setFilters({
      search: '',
      category: '',
      colour: '',
      size: '',
      minPrice: '',
      maxPrice: '',
      sort: 'latest',
      offers: false,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">All Products</h1>
          <p className="text-sm text-gray-600">
            Showing {products.length} active product(s) with live stock
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="sort-select" className="text-sm font-medium text-gray-700">
            Sort by:
          </label>
          <select
            id="sort-select"
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            <option value="latest">Latest products first</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-4">
        {/* Sidebar Filters */}
        <aside className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 lg:self-start">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Reset
            </button>
          </div>

          <div>
            <label htmlFor="filter-search" className="mb-1 block text-xs font-semibold text-gray-700">
              Search
            </label>
            <input
              id="filter-search"
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Product name..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-semibold text-gray-700">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              {(meta.categories || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-colour" className="mb-1 block text-xs font-semibold text-gray-700">
              Colour
            </label>
            <select
              id="filter-colour"
              value={filters.colour}
              onChange={(e) => setFilters((f) => ({ ...f, colour: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All Colours</option>
              {(meta.colours || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-size" className="mb-1 block text-xs font-semibold text-gray-700">
              Size
            </label>
            <select
              id="filter-size"
              value={filters.size}
              onChange={(e) => setFilters((f) => ({ ...f, size: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All Sizes</option>
              {(meta.sizes || []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-gray-700">Price Range (₹)</span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                aria-label="Minimum price"
                value={filters.minPrice}
                onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                aria-label="Maximum price"
                value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={filters.offers}
              onChange={(e) => setFilters((f) => ({ ...f, offers: e.target.checked }))}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            Discounted Offers Only
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">Loading products...</p>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
              <p className="text-base font-semibold text-gray-800">No matching products found</p>
              <p className="mt-1 text-sm text-gray-500">Try clearing or adjusting your filters.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <CustomerLayout>
      <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading catalog...</div>}>
        <ProductListingContent />
      </Suspense>
    </CustomerLayout>
  );
}
