'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, X, Upload } from 'lucide-react';
import AdminLayout from '../../../components/AdminLayout';
import { adminFetch, formatRs, getAdminToken } from '../../../lib/api';

function buildVariantMatrix(colours, sizes, existingVariants = []) {
  const map = new Map(
    existingVariants.map((v) => [`${v.colour.toLowerCase()}__${v.size.toLowerCase()}`, v.stock])
  );
  const matrix = [];
  for (const c of colours) {
    for (const s of sizes) {
      const key = `${c.toLowerCase()}__${s.toLowerCase()}`;
      matrix.push({
        colour: c,
        size: s,
        stock: map.has(key) ? map.get(key) : 0,
      });
    }
  }
  return matrix;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('latest');
  const [msg, setMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    category: '',
    imagesText: '',
    mrp: '',
    offerPrice: '',
    gstApplicable: false,
    gstPercentage: 0,
    status: 'Active',
    featured: false,
    coloursText: 'Red, Blue, Black',
    sizesText: 'S, M, L',
    variants: buildVariantMatrix(['Red', 'Blue', 'Black'], ['S', 'M', 'L']),
  });
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef(null);

  const loadProducts = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    if (sort) params.set('sort', sort);

    adminFetch(`/api/admin/products?${params.toString()}`)
      .then((d) => setProducts(d.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, statusFilter, sort]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) dlg.showModal();
    else if (!modalOpen && dlg.open) dlg.close();
  }, [modalOpen]);

  const openCreateModal = () => {
    setEditingId(null);
    const cols = ['Red', 'Blue', 'Black'];
    const szs = ['S', 'M', 'L'];
    setForm({
      name: '',
      description: '',
      category: '',
      imagesText: '',
      mrp: '',
      offerPrice: '',
      gstApplicable: false,
      gstPercentage: 0,
      status: 'Active',
      featured: false,
      coloursText: cols.join(', '),
      sizesText: szs.join(', '),
      variants: buildVariantMatrix(cols, szs),
    });
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p._id);
    const cols = p.colours?.length ? p.colours : ['Standard'];
    const szs = p.sizes?.length ? p.sizes : ['One Size'];
    setForm({
      name: p.name,
      description: p.description || '',
      category: p.category,
      imagesText: (p.images || []).join('\n'),
      mrp: String(p.mrp),
      offerPrice: String(p.offerPrice),
      gstApplicable: Boolean(p.gstApplicable),
      gstPercentage: p.gstPercentage || 0,
      status: p.status,
      featured: Boolean(p.featured),
      coloursText: cols.join(', '),
      sizesText: szs.join(', '),
      variants: buildVariantMatrix(cols, szs, p.variants || []),
    });
    setModalOpen(true);
  };

  const regenerateMatrix = (newColoursText, newSizesText) => {
    const cols = newColoursText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const szs = newSizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setForm((prev) => ({
      ...prev,
      coloursText: newColoursText,
      sizesText: newSizesText,
      variants: buildVariantMatrix(cols, szs, prev.variants),
    }));
  };

  const handleImageUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fd = new FormData();
    for (const f of files) fd.append('images', f);
    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'x-admin-token': getAdminToken() },
        body: fd,
      });
      const data = await res.json();
      if (data.urls?.length) {
        setForm((prev) => ({
          ...prev,
          imagesText: [prev.imagesText, ...data.urls].filter(Boolean).join('\n'),
        }));
      }
    } catch {
      setMsg('Image upload failed.');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const colours = form.coloursText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const sizes = form.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const images = form.imagesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: form.name,
        description: form.description,
        category: form.category,
        images,
        mrp: Number(form.mrp),
        offerPrice: Number(form.offerPrice),
        gstApplicable: form.gstApplicable,
        gstPercentage: form.gstApplicable ? Number(form.gstPercentage) : 0,
        status: form.status,
        featured: form.featured,
        colours,
        sizes,
        variants: form.variants,
      };

      if (editingId) {
        await adminFetch(`/api/admin/products/${editingId}`, {
          method: 'PUT',
          body: payload,
        });
        setMsg('Product updated successfully.');
      } else {
        await adminFetch('/api/admin/products', {
          method: 'POST',
          body: payload,
        });
        setMsg('Product created successfully.');
      }
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete or safely deactivate this product?')) return;
    try {
      const d = await adminFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      setMsg(d.message);
      loadProducts();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Product & Variant Stock Management</h1>
            <p className="text-sm text-slate-600">
              Manage products, pricing, GST, and colour-wise × size-wise inventory.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
            {msg}
          </div>
        )}

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <input
            type="search"
            placeholder="Search by name, ID, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="latest">Latest First</option>
            <option value="price_asc">Offer Price: Low to High</option>
            <option value="price_desc">Offer Price: High to Low</option>
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading products...</p>
          ) : (
            <div tabIndex={0} role="region" aria-label="Admin Products Table" className="table-wrapper">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">Product ID</th>
                    <th className="py-3 pr-4">Product</th>
                    <th className="py-3 pr-4">MRP</th>
                    <th className="py-3 pr-4">Offer Price</th>
                    <th className="py-3 pr-4">Total Stock</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Created</th>
                    <th className="py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p._id}>
                      <th className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">
                        {p.productId}
                      </th>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.images?.[0] || 'https://placehold.co/48x48?text=P'}
                            alt={p.name}
                            className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 line-through">{formatRs(p.mrp)}</td>
                      <td className="py-3 pr-4 font-bold text-slate-900">{formatRs(p.offerPrice)}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-800">{p.totalStock}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            p.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">
                        {new Date(p.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p._id)}
                            aria-label={`Delete ${p.name}`}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      {/* Add / Edit Product Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        aria-labelledby="prod-modal-title"
        className="m-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h1 id="prod-modal-title" className="text-lg font-bold text-slate-900">
            {editingId ? 'Edit Product & Variant Stock' : 'Add New Product'}
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close product modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="max-h-[80vh] space-y-4 overflow-y-auto p-6 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Product Name *
              </label>
              <input
                id="p-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="p-cat" className="mb-1 block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <input
                id="p-cat"
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="p-desc" className="mb-1 block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              id="p-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="p-mrp" className="mb-1 block text-xs font-semibold text-slate-700">
                MRP (₹) *
              </label>
              <input
                id="p-mrp"
                type="number"
                min={1}
                required
                value={form.mrp}
                onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="p-offer" className="mb-1 block text-xs font-semibold text-slate-700">
                Offer Price (₹) *
              </label>
              <input
                id="p-offer"
                type="number"
                min={1}
                required
                value={form.offerPrice}
                onChange={(e) => setForm((f) => ({ ...f, offerPrice: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="p-status" className="mb-1 block text-xs font-semibold text-slate-700">
                Status
              </label>
              <select
                id="p-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="h-4 w-4 rounded"
                />
                Featured Product
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.gstApplicable}
                onChange={(e) => setForm((f) => ({ ...f, gstApplicable: e.target.checked }))}
                className="h-4 w-4 rounded"
              />
              GST Applicable
            </label>
            {form.gstApplicable && (
              <div className="flex items-center gap-2">
                <label htmlFor="p-gst" className="text-xs font-semibold text-slate-700">
                  GST %:
                </label>
                <input
                  id="p-gst"
                  type="number"
                  min={0}
                  max={100}
                  value={form.gstPercentage}
                  onChange={(e) => setForm((f) => ({ ...f, gstPercentage: e.target.value }))}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="p-imgs" className="text-xs font-semibold text-slate-700">
                Product Images (URLs, one per line, or upload)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                <Upload className="h-3.5 w-3.5" /> Upload Images
                <input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
            <textarea
              id="p-imgs"
              rows={2}
              value={form.imagesText}
              onChange={(e) => setForm((f) => ({ ...f, imagesText: e.target.value }))}
              placeholder="https://images.unsplash.com/..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>

          {/* Colours & Sizes */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-cols" className="mb-1 block text-xs font-semibold text-slate-700">
                Colours (comma-separated)
              </label>
              <input
                id="p-cols"
                type="text"
                value={form.coloursText}
                onChange={(e) => regenerateMatrix(e.target.value, form.sizesText)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-sizes" className="mb-1 block text-xs font-semibold text-slate-700">
                Sizes (comma-separated)
              </label>
              <input
                id="p-sizes"
                type="text"
                value={form.sizesText}
                onChange={(e) => regenerateMatrix(form.coloursText, e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Colour x Size Stock Matrix */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
              Colour × Size Inventory Matrix
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {form.variants.map((v, idx) => (
                <div
                  key={`${v.colour}-${v.size}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <span className="text-xs font-semibold text-slate-800">
                    {v.colour} / {v.size}
                  </span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Stock for ${v.colour} ${v.size}`}
                    value={v.stock}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setForm((prev) => ({
                        ...prev,
                        variants: prev.variants.map((item, i) =>
                          i === idx ? { ...item, stock: val } : item
                        ),
                      }));
                    }}
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-bold"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </dialog>
    </AdminLayout>
  );
}
