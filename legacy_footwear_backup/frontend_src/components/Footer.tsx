"use client";

import React from "react";
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-12 text-zinc-500 transition-colors">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div>
            <span className="font-outfit text-lg font-bold tracking-tight bg-gradient-to-r from-purple-500 to-indigo-500 bg-clip-text text-transparent">
              STEPLUX
            </span>
            <p className="mt-4 text-xs leading-relaxed text-zinc-400">
              India's first multi-vendor marketplace dedicated to elite and luxury footwear. Step into comfort, quality, and authenticity.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-200">
              Shop Footwear
            </h4>
            <ul className="mt-4 space-y-2 text-xs">
              <li><Link href="/products?category=Sports" className="hover:text-purple-500">Sports & Running</Link></li>
              <li><Link href="/products?category=Casual" className="hover:text-purple-500">Sneakers & Loafers</Link></li>
              <li><Link href="/products?category=Formal" className="hover:text-purple-500">Formal Shoes</Link></li>
              <li><Link href="/products?category=Kids" className="hover:text-purple-500">Kids Collection</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-200">
              Sellers Portal
            </h4>
            <ul className="mt-4 space-y-2 text-xs">
              <li><Link href="/seller" className="hover:text-purple-500">Merchant Registration</Link></li>
              <li><Link href="/seller" className="hover:text-purple-500">Fulfillment Dashboard</Link></li>
              <li><Link href="/seller" className="hover:text-purple-500">Sponsored Ads Center</Link></li>
              <li><Link href="/seller" className="hover:text-purple-500">Merchant Terms</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-200">
              Newsletter
            </h4>
            <p className="mt-4 text-xs text-zinc-400">
              Subscribe to get notified about Flash Sales and deals.
            </p>
            <form className="mt-3 flex" onSubmit={(e) => e.preventDefault()}>
              <input
                type="email"
                placeholder="Enter email"
                className="w-full rounded-l-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs focus:border-purple-500 focus:outline-none dark:text-white"
              />
              <button
                type="submit"
                className="rounded-r-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700"
              >
                Join
              </button>
            </form>
          </div>
        </div>
        <div className="mt-8 border-t border-zinc-200 dark:border-zinc-700/30 pt-8 text-center text-xs">
          <p>© {new Date().getFullYear()} StepLux Marketplace. All rights reserved. Designed for elite shopping.</p>
        </div>
      </div>
    </footer>
  );
}
