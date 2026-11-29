"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGlobalState } from "../context/StateContext";
import { Search, ShoppingCart, Heart, Sun, Moon, User, Menu, X, Mic, RefreshCw } from "lucide-react";
import VoiceSearch from "./VoiceSearch";

export default function Navbar() {
  const router = useRouter();
  const { user, logout, cart, wishlist, darkMode, toggleDarkMode } = useGlobalState();
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const suggestionRef = useRef<HTMLFormElement>(null);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch AI autocomplete suggestions
  useEffect(() => {
    if (searchQuery.trim().length > 1) {
      const delayDebounceFn = setTimeout(async () => {
        try {
          const res = await fetch(`http://localhost:5000/api/products/suggestions?q=${searchQuery}`);
          if (res.ok) {
            const data = await res.json();
            setSuggestions(data);
            setShowSuggestions(true);
          }
        } catch (err) {
          console.error("Error fetching suggestions:", err);
        }
      }, 300);
      return () => clearTimeout(delayDebounceFn);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery)}`);
      setShowSuggestions(false);
    }
  };

  const handleSuggestionClick = (val: string) => {
    setSearchQuery(val);
    router.push(`/products?search=${encodeURIComponent(val)}`);
    setShowSuggestions(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <span className="font-outfit text-2xl font-extrabold tracking-tight bg-gradient-to-r from-purple-500 to-indigo-500 bg-clip-text text-transparent">
            STEPLUX
          </span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-500/10 text-purple-500 uppercase tracking-widest border border-purple-500/20">
            Marketplace
          </span>
        </Link>

        {/* Categories Link for Large Screens */}
        <nav className="hidden md:flex space-x-8 text-sm font-medium">
          <Link href="/products?category=Sports" className="hover:text-purple-500 transition-colors">Sports</Link>
          <Link href="/products?category=Casual" className="hover:text-purple-500 transition-colors">Casual</Link>
          <Link href="/products?category=Formal" className="hover:text-purple-500 transition-colors">Formal</Link>
          <Link href="/products?category=Women" className="hover:text-purple-500 transition-colors">Women</Link>
          <Link href="/products?category=Kids" className="hover:text-purple-500 transition-colors">Kids</Link>
        </nav>

        {/* Search Engine */}
        <form onSubmit={handleSearchSubmit} className="relative hidden sm:block w-72 lg:w-96" ref={suggestionRef}>
          <div className="relative">
            <input
              type="text"
              placeholder="Search footwear with AI..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchQuery.trim() && setShowSuggestions(true)}
              className="w-full rounded-full border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-4 py-2 pr-10 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
            />
            <div className="absolute right-3 top-2.5 flex items-center space-x-2 text-zinc-400">
              <button type="button" onClick={() => setShowVoiceModal(true)} title="Voice Search">
                <Mic size={16} className="hover:text-purple-500 transition-colors" />
              </button>
              <button type="submit">
                <Search size={16} className="hover:text-purple-500 transition-colors" />
              </button>
            </div>
          </div>

          {/* Autocomplete Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute top-full left-0 z-50 mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl overflow-hidden">
              {suggestions.map((val, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSuggestionClick(val)}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800/50 text-zinc-800 dark:text-zinc-200 block truncate"
                >
                  {val}
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Buttons / Actions */}
        <div className="flex items-center space-x-4">
          {/* Theme Switcher */}
          <button
            onClick={toggleDarkMode}
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            title="Toggle Theme"
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          {/* Wishlist Link */}
          <Link
            href="/products?wishlist=true"
            className="relative rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            title="Wishlist"
          >
            <Heart size={20} />
            {wishlist.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                {wishlist.length}
              </span>
            )}
          </Link>

          {/* Cart Link */}
          <Link
            href="/cart"
            className="relative rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            title="Shopping Cart"
          >
            <ShoppingCart size={20} />
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-purple-500 text-[10px] font-bold text-white">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </Link>

          {/* User Auth Portal Menu */}
          <div className="relative">
            {user ? (
              <div>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center space-x-1 rounded-full p-1 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 focus:outline-none"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-500 text-sm font-semibold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden md:inline-block pr-1 text-sm font-medium pl-1 max-w-[80px] truncate">
                    {user.name.split(" ")[0]}
                  </span>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 shadow-2xl">
                    <div className="px-3 py-2 border-b border-zinc-100 dark:border-zinc-800/50">
                      <p className="text-xs text-zinc-400">Signed in as</p>
                      <p className="text-sm font-semibold truncate text-zinc-800 dark:text-zinc-200">{user.email}</p>
                      <div className="mt-1 flex items-center justify-between text-xs text-zinc-500">
                        <span>Wallet: <b>₹{user.walletBalance}</b></span>
                        <span>Points: <b>{user.rewardPoints}</b></span>
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/products?orders=true"
                        onClick={() => setShowProfileMenu(false)}
                        className="block rounded-lg px-3 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
                      >
                        My Orders & Returns
                      </Link>

                      {user.role === "seller" && (
                        <Link
                          href="/seller"
                          onClick={() => setShowProfileMenu(false)}
                          className="block rounded-lg px-3 py-2 text-sm text-purple-600 dark:text-purple-400 font-medium hover:bg-purple-500/5"
                        >
                          Seller Dashboard
                        </Link>
                      )}

                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setShowProfileMenu(false)}
                          className="block rounded-lg px-3 py-2 text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:bg-indigo-500/5"
                        >
                          Admin Console
                        </Link>
                      )}

                      {user.role === "customer" && (
                        <Link
                          href="/seller"
                          onClick={() => setShowProfileMenu(false)}
                          className="block rounded-lg px-3 py-2 text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/50"
                        >
                          Become a Seller
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-zinc-100 dark:border-zinc-800/50 pt-1 mt-1">
                      <button
                        onClick={() => {
                          logout();
                          setShowProfileMenu(false);
                          router.push("/");
                        }}
                        className="w-full text-left rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-500/5"
                      >
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/products?auth=true"
                className="flex items-center space-x-1 rounded-full bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 transition-all shadow-md hover:shadow-purple-500/20"
              >
                <User size={14} />
                <span>Login / Register</span>
              </Link>
            )}
          </div>

          {/* Mobile Menu Icon */}
          <button
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            className="md:hidden rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
          >
            {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Voice Search Modal */}
      {showVoiceModal && (
        <VoiceSearch
          onClose={() => setShowVoiceModal(false)}
          onResult={(text) => {
            setSearchQuery(text);
            router.push(`/products?search=${encodeURIComponent(text)}`);
            setShowVoiceModal(false);
          }}
        />
      )}

      {/* Mobile Drawer Navigation Menu */}
      {showMobileMenu && (
        <div className="md:hidden border-t border-zinc-100 dark:border-zinc-800/50 bg-white dark:bg-zinc-950 p-4 space-y-4 shadow-xl">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-4 py-2 pr-10 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
            />
            <button type="submit" className="absolute right-3 top-2.5 text-zinc-400">
              <Search size={16} />
            </button>
          </form>

          <nav className="flex flex-col space-y-3 font-medium text-sm px-2">
            <Link href="/products?category=Sports" onClick={() => setShowMobileMenu(false)} className="hover:text-purple-500">Sports</Link>
            <Link href="/products?category=Casual" onClick={() => setShowMobileMenu(false)} className="hover:text-purple-500">Casual</Link>
            <Link href="/products?category=Formal" onClick={() => setShowMobileMenu(false)} className="hover:text-purple-500">Formal</Link>
            <Link href="/products?category=Women" onClick={() => setShowMobileMenu(false)} className="hover:text-purple-500">Women</Link>
            <Link href="/products?category=Kids" onClick={() => setShowMobileMenu(false)} className="hover:text-purple-500">Kids</Link>
          </nav>
        </div>
      )}
    </header>
  );
}
