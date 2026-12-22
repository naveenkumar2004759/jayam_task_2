'use client';

import React from 'react';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-gray-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">ROUND STORE</h2>
          <p className="mt-2 text-sm text-gray-600">
            Modern apparel, footwear, and everyday essentials with live variant inventory and instant order tracking.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Shop</h3>
          <ul className="mt-3 space-y-2 text-sm text-gray-600">
            <li><Link href="/products" className="hover:text-indigo-600">All Products</Link></li>
            <li><Link href="/products?offers=true" className="hover:text-indigo-600">Special Offers</Link></li>
            <li><Link href="/products?sort=latest" className="hover:text-indigo-600">Latest Arrivals</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Account & Portals</h3>
          <ul className="mt-3 space-y-2 text-sm text-gray-600">
            <li><Link href="/user" className="hover:text-indigo-600">Customer Dashboard</Link></li>
            <li><Link href="/user/orders" className="hover:text-indigo-600">Order History & Invoices</Link></li>
            <li><Link href="/user/wishlist" className="hover:text-indigo-600">My Wishlist</Link></li>
            <li><Link href="/admin" className="hover:text-indigo-600">Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Contact</h3>
          <ul className="mt-3 space-y-1.5 text-sm text-gray-600">
            <li>Round Lifestyle Pvt. Ltd.</li>
            <li>42 Anna Salai, Guindy, Chennai - 600032</li>
            <li>Email: support@roundstore.com</li>
            <li>Phone: +91 98405 99789</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-100 py-4 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} Round Lifestyle Pvt. Ltd. All rights reserved.
      </div>
    </footer>
  );
}
