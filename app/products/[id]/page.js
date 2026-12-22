'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Heart, ShoppingCart, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import CustomerLayout from '../../../components/CustomerLayout';
import { apiFetch, formatRs } from '../../../lib/api';
import { useStore } from '../../../context/StoreContext';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { wishlistIds, toggleWishlist, addToCart, showToast } = useStore();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedColour, setSelectedColour] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/products/${id}`)
      .then((data) => {
        const p = data.product;
        setProduct(p);
        const firstInStock = (p.variants || []).find((v) => v.stock > 0) || p.variants?.[0];
        if (firstInStock) {
          setSelectedColour(firstInStock.colour);
          setSelectedSize(firstInStock.size);
        } else {
          setSelectedColour(p.colours?.[0] || '');
          setSelectedSize(p.sizes?.[0] || '');
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const variantStock = useMemo(() => {
    if (!product || !selectedColour || !selectedSize) return 0;
    const match = (product.variants || []).find(
      (v) =>
        v.colour.toLowerCase() === selectedColour.toLowerCase() &&
        v.size.toLowerCase() === selectedSize.toLowerCase()
    );
    return match ? match.stock : 0;
  }, [product, selectedColour, selectedSize]);

  useEffect(() => {
    setQuantity((q) => (variantStock > 0 ? Math.min(Math.max(1, q), variantStock) : 1));
  }, [variantStock]);

  const handleAddToCart = async () => {
    if (!product) return;
    if (variantStock <= 0) {
      showToast('Selected colour and size combination is out of stock.', 'error');
      return;
    }
    try {
      await addToCart({
        product,
        colour: selectedColour,
        size: selectedSize,
        quantity,
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-gray-500">
          Loading product details...
        </div>
      </CustomerLayout>
    );
  }

  if (error || !product) {
    return (
      <CustomerLayout>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <p className="text-lg font-semibold text-gray-900">{error || 'Product not found'}</p>
          <Link href="/products" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
            ← Back to Products
          </Link>
        </div>
      </CustomerLayout>
    );
  }

  const isWishlisted = wishlistIds.includes(product._id);
  const discount =
    product.mrp > product.offerPrice
      ? Math.round(((product.mrp - product.offerPrice) / product.mrp) * 100)
      : 0;

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          href="/products"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Products
        </Link>

        <div className="grid gap-10 lg:grid-cols-2">
          {/* Images */}
          <div className="space-y-4">
            <div className="aspect-square overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <img
                src={
                  product.images?.[selectedImage] ||
                  product.images?.[0] ||
                  'https://placehold.co/700x700?text=Product'
                }
                alt={product.name}
                className="h-full w-full object-cover"
              />
            </div>

            {product.images?.length > 1 && (
              <div className="flex gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`h-20 w-20 overflow-hidden rounded-xl border-2 ${
                      selectedImage === idx ? 'border-indigo-600' : 'border-gray-200'
                    }`}
                  >
                    <img src={img} alt={`${product.name} ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {product.category} • {product.productId}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-gray-900">{product.name}</h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-gray-900">
                {formatRs(product.offerPrice)}
              </span>
              {product.mrp > product.offerPrice && (
                <>
                  <span className="text-lg text-gray-400 line-through">{formatRs(product.mrp)}</span>
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700">
                    Save {discount}%
                  </span>
                </>
              )}
            </div>

            <p className="mt-2 text-xs text-gray-600">
              GST:{' '}
              {product.gstApplicable ? (
                <span className="font-semibold text-gray-800">
                  Yes ({product.gstPercentage}% applicable at checkout)
                </span>
              ) : (
                <span className="font-semibold text-gray-800">No</span>
              )}
            </p>

            <p className="mt-5 text-sm leading-relaxed text-gray-700">{product.description}</p>

            {/* Colour Selection */}
            <div className="mt-6">
              <span className="block text-sm font-semibold text-gray-900">
                Colour: <span className="font-normal text-gray-600">{selectedColour}</span>
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {(product.colours || []).map((colour) => (
                  <button
                    key={colour}
                    type="button"
                    onClick={() => setSelectedColour(colour)}
                    className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                      selectedColour === colour
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {colour}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selection */}
            <div className="mt-5">
              <span className="block text-sm font-semibold text-gray-900">
                Size: <span className="font-normal text-gray-600">{selectedSize}</span>
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {(product.sizes || []).map((size) => {
                  const stockForSize =
                    (product.variants || []).find(
                      (v) =>
                        v.colour.toLowerCase() === selectedColour.toLowerCase() &&
                        v.size.toLowerCase() === size.toLowerCase()
                    )?.stock ?? 0;

                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                        selectedSize === size
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                      } ${stockForSize === 0 ? 'opacity-60' : ''}`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Stock Status */}
            <div className="mt-5 flex items-center gap-2 text-sm">
              {variantStock > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {variantStock} unit(s) available for {selectedColour} / {selectedSize}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                  <AlertCircle className="h-4 w-4" />
                  Out of stock for {selectedColour} / {selectedSize}
                </span>
              )}
            </div>

            {/* Quantity & Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label htmlFor="product-qty" className="text-sm font-semibold text-gray-800">
                  Qty:
                </label>
                <input
                  id="product-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, variantStock)}
                  disabled={variantStock <= 0}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(1, Math.min(variantStock || 1, Number(e.target.value) || 1)))
                  }
                  className="w-20 rounded-xl border border-gray-300 px-3 py-2.5 text-center text-sm font-semibold"
                />
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={variantStock <= 0}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>{variantStock > 0 ? 'Add to Cart' : 'Currently Unavailable'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product._id)}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{isWishlisted ? 'Wishlisted' : 'Wishlist'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
