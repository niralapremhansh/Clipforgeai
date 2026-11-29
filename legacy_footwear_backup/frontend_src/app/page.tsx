"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Chatbot from "../components/Chatbot";
import { useGlobalState } from "../context/StateContext";
import { Zap, Flame, Award, ArrowRight, Star, ShoppingBag, Eye, Users } from "lucide-react";

interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  oldPrice?: number;
  images: string[];
  rating: number;
  isSponsored?: boolean;
}

export default function Home() {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlist } = useGlobalState();
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [sponsoredProducts, setSponsoredProducts] = useState<Product[]>([]);
  const [timeLeft, setTimeLeft] = useState(14400); // 4 hours countdown

  // Countdown timer for Flash Sale
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 14400));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/products");
        if (res.ok) {
          const data: Product[] = await res.json();
          setFeaturedProducts(data.slice(0, 4));
          setSponsoredProducts(data.filter((p) => p.isSponsored).slice(0, 3));
        }
      } catch (err) {
        console.error("Error fetching homepage products:", err);
      }
    };
    fetchProducts();
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      {/* Hero Banner Grid Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 w-full">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-800 to-indigo-900 px-6 py-16 sm:px-12 sm:py-20 shadow-2xl">
          {/* Decorative shapes */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 h-64 w-64 rounded-full bg-purple-500/20 blur-2xl"></div>
          <div className="absolute bottom-0 left-0 -mb-10 -ml-10 h-64 w-64 rounded-full bg-indigo-500/20 blur-2xl"></div>
          
          <div className="relative max-w-xl text-left">
            <span className="inline-flex items-center rounded-full bg-purple-500/20 px-3 py-1 text-xs font-semibold text-purple-300 border border-purple-500/30 uppercase tracking-wider">
              Mega Sale Event Live
            </span>
            <h1 className="mt-6 font-outfit text-4xl sm:text-5xl font-black leading-tight text-white">
              STEP INTO THE <br/>
              <span className="bg-gradient-to-r from-purple-400 to-pink-300 bg-clip-text text-transparent">
                FUTURE OF STYLE
              </span>
            </h1>
            <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
              Unlock up to 40% discount on official Nike Air, Court, and classic loafers. Claim welcome reward points instantly on sign-up.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/products"
                className="rounded-full bg-white px-6 py-3 text-sm font-bold text-zinc-900 hover:bg-zinc-100 transition-all shadow-lg shadow-white/10"
              >
                Shop New Arrivals
              </Link>
              <Link
                href="/products?auth=true"
                className="rounded-full bg-purple-600 px-6 py-3 text-sm font-bold text-white hover:bg-purple-700 transition-all"
              >
                Claim ₹100 Welcome Bonus
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Cards Row */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="flex items-center justify-between">
          <h2 className="font-outfit text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-200">
            Browse Categories
          </h2>
          <Link href="/products" className="flex items-center text-xs font-semibold text-purple-500 hover:underline">
            View All <ArrowRight size={14} className="ml-1" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {[
            { name: "Sports", desc: "Runners & Trainers", color: "from-blue-500/20 to-cyan-500/20" },
            { name: "Casual", desc: "Sneakers & Boots", color: "from-purple-500/20 to-indigo-500/20" },
            { name: "Formal", desc: "Loafers & Oxfords", color: "from-amber-500/20 to-orange-500/20" },
            { name: "Women", desc: "Heels & Wedges", color: "from-pink-500/20 to-rose-500/20" },
            { name: "Kids", desc: "Soft & Durable", color: "from-green-500/20 to-emerald-500/20" },
            { name: "Brands", desc: "Nike, Adidas", color: "from-zinc-500/20 to-slate-500/20" }
          ].map((cat, idx) => (
            <Link
              key={idx}
              href={`/products?category=${cat.name}`}
              className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 hover:scale-[1.02] transition-all hover:border-purple-500/40"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${cat.color} text-zinc-850 dark:text-white font-bold text-lg group-hover:scale-110 transition-transform`}>
                {cat.name.charAt(0)}
              </div>
              <h3 className="mt-4 text-sm font-bold text-zinc-900 dark:text-zinc-200">{cat.name}</h3>
              <p className="mt-1 text-[10px] text-zinc-400">{cat.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Flash Sale Countdown Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 w-full">
        <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-xl flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center space-x-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-500">
              <Zap size={24} className="animate-bounce" />
            </div>
            <div>
              <h3 className="font-outfit text-lg font-black text-zinc-900 dark:text-zinc-200">FLASH DEAL OF THE DAY</h3>
              <p className="text-xs text-zinc-400">Limited quantity sneaker discounts refresh hourly.</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Ending In:</span>
            <span className="font-mono text-sm font-bold text-orange-500">{formatTime(timeLeft)}</span>
          </div>
        </div>
      </section>

      {/* Product Display Rows */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Product Feed (Featured Products) */}
          <div className="lg:col-span-3">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-outfit text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-200 flex items-center">
                <Flame className="text-orange-500 mr-2" size={20} /> Featured Products
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {featuredProducts.map((p) => (
                <div
                  key={p.id}
                  className="group relative rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-1 transition-all"
                >
                  <Link href={`/products/${p.id}`} className="block h-56 w-full relative bg-zinc-100 dark:bg-zinc-950 overflow-hidden">
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {p.isSponsored && (
                      <span className="absolute top-3 left-3 rounded-md bg-purple-600/90 px-2 py-0.5 text-[9px] font-bold text-white uppercase tracking-widest">
                        Sponsored
                      </span>
                    )}
                  </Link>

                  <div className="p-5">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-[10px] uppercase font-bold text-zinc-400">{p.brand}</p>
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-1 line-clamp-1">
                          <Link href={`/products/${p.id}`}>{p.name}</Link>
                        </h3>
                      </div>
                      <div className="flex items-center space-x-0.5 text-orange-500 text-xs font-semibold">
                        <Star size={12} fill="currentColor" />
                        <span>{p.rating}</span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-baseline space-x-2">
                        <span className="text-base font-black text-zinc-950 dark:text-white">₹{p.price}</span>
                        {p.oldPrice && (
                          <span className="text-xs text-zinc-400 line-through">₹{p.oldPrice}</span>
                        )}
                      </div>
                      <button
                        onClick={() => addToCart({
                          productId: p.id,
                          name: p.name,
                          image: p.images[0],
                          price: p.price,
                          quantity: 1,
                          size: 8,
                          color: "Black",
                          sellerId: "sel_nike",
                          storeName: "Nike India Store"
                        })}
                        className="rounded-full bg-purple-600 p-2 text-white hover:bg-purple-700 transition-colors shadow-md shadow-purple-500/10"
                        title="Add to Cart"
                      >
                        <ShoppingBag size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sponsored Side Panel (AI suggestions or sponsored ads) */}
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md h-fit">
            <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 flex items-center border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
              <Award className="text-purple-500 mr-2" size={16} /> Sponsored Brand Ads
            </h3>
            
            <div className="mt-4 space-y-4">
              {sponsoredProducts.map((p) => (
                <div key={p.id} className="flex items-center space-x-3 group border-b border-zinc-50 dark:border-zinc-800/50 pb-4">
                  <div className="h-16 w-16 overflow-hidden rounded-xl bg-zinc-150 relative">
                    <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate">
                      <Link href={`/products/${p.id}`}>{p.name}</Link>
                    </h4>
                    <p className="text-[10px] text-zinc-400">{p.brand}</p>
                    <p className="text-xs font-black text-purple-500 mt-1">₹{p.price}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Referral & Invite Dashboard Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 w-full">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-900 via-purple-900 to-pink-900 p-8 shadow-xl flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center space-x-4 max-w-lg">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-pink-300">
              <Users size={24} />
            </div>
            <div>
              <h3 className="font-outfit text-lg font-bold text-white">Share StepLux, Earn Cashback!</h3>
              <p className="text-xs text-purple-200 leading-relaxed mt-1">
                Invite your friends using your referral code. You get 150 reward points (₹150) and they get 50 points (₹50) upon signing up.
              </p>
            </div>
          </div>
          <Link
            href="/products?auth=true"
            className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-purple-950 hover:bg-purple-100 transition-all shadow-md"
          >
            Get Referral Code
          </Link>
        </div>
      </section>

      <Chatbot />
      <Footer />
    </div>
  );
}
