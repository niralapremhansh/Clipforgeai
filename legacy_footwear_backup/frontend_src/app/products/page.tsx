"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Chatbot from "../../components/Chatbot";
import { useGlobalState } from "../../context/StateContext";
import {
  SlidersHorizontal,
  Star,
  ShoppingBag,
  Heart,
  Eye,
  GitCompare,
  Check,
  TrendingDown,
  Clock,
  MapPin,
  Calendar,
  X,
  Smartphone,
  Mail,
  Loader2,
  Receipt
} from "lucide-react";

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  price: number;
  oldPrice?: number;
  images: string[];
  colors: string[];
  sizes: number[];
  rating: number;
  stock: number;
}

interface OrderTimeline {
  status: string;
  description: string;
  timestamp: string;
}

interface OrderItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  size: number;
  color: string;
  sellerId: string;
  storeName: string;
  status: string;
  deliveryDate?: string;
  trackingId?: string;
}

interface Order {
  id: string;
  items: OrderItem[];
  shippingAddress: any;
  paymentMethod: string;
  paymentStatus: string;
  subTotal: number;
  tax: number;
  shippingFee: number;
  discount: number;
  grandTotal: number;
  status: string;
  timeline: OrderTimeline[];
  createdAt: string;
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    user,
    token,
    login,
    addToCart,
    wishlist,
    toggleWishlist,
    comparison,
    toggleComparison
  } = useGlobalState();

  // Route modes
  const isAuthView = searchParams.get("auth") === "true";
  const isOrdersView = searchParams.get("orders") === "true";

  // Catalog State
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(15000);
  const [sortBy, setSortBy] = useState("newest");
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");

  // Auth State
  const [isSignUp, setIsSignUp] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authName, setAuthName] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authRefCode, setAuthRefCode] = useState("");
  const [authOTP, setAuthOTP] = useState("");
  const [showOTPVerification, setShowOTPVerification] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Orders State
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Compare detail state
  const [compareDetailOpen, setCompareDetailOpen] = useState(false);
  const [compareProductsList, setCompareProductsList] = useState<Product[]>([]);

  // Category and Search updates from query
  useEffect(() => {
    const cat = searchParams.get("category") || "";
    setSelectedCategory(cat);
    const search = searchParams.get("search") || "";
    setSearchQuery(search);
  }, [searchParams]);

  // Load Products
  useEffect(() => {
    if (isAuthView || isOrdersView) return;
    const loadCatalog = async () => {
      setLoadingProducts(true);
      try {
        let url = `http://localhost:5000/api/products?sortBy=${sortBy}`;
        if (selectedCategory) url += `&category=${selectedCategory}`;
        if (selectedBrands.length > 0) url += `&brand=${selectedBrands.join(",")}`;
        if (minPrice > 0) url += `&minPrice=${minPrice}`;
        if (maxPrice < 15000) url += `&maxPrice=${maxPrice}`;
        if (searchQuery) url += `&search=${searchQuery}`;

        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setProducts(data);
        }
      } catch (err) {
        console.error("Failed loading catalog:", err);
      } finally {
        setLoadingProducts(false);
      }
    };
    loadCatalog();
  }, [selectedCategory, selectedBrands, minPrice, maxPrice, sortBy, searchQuery, isAuthView, isOrdersView]);

  // Load User Orders
  useEffect(() => {
    if (!isOrdersView || !token) return;
    const fetchOrders = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/orders", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setOrders(data);
        }
      } catch (err) {
        console.error("Failed to load orders:", err);
      }
    };
    fetchOrders();
  }, [isOrdersView, token]);

  // Fetch Compare Products Details
  useEffect(() => {
    if (comparison.length > 0) {
      const fetchCompare = async () => {
        try {
          const res = await fetch(`http://localhost:5000/api/products/compare?ids=${comparison.join(",")}`);
          if (res.ok) {
            const data = await res.json();
            setCompareProductsList(data);
          }
        } catch (err) {
          console.error("Failed loading comparison list:", err);
        }
      };
      fetchCompare();
    } else {
      setCompareProductsList([]);
    }
  }, [comparison]);

  // Auth Operations
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setAuthLoading(true);

    try {
      if (isSignUp) {
        // Sign Up Flow
        const res = await fetch("http://localhost:5000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: authName,
            email: authEmail,
            password: authPass,
            referralCode: authRefCode || undefined,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          setAuthSuccess(data.message);
          setShowOTPVerification(true);
        } else {
          setAuthError(data.message);
        }
      } else {
        // Log In Flow
        const res = await fetch("http://localhost:5000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail, password: authPass }),
        });

        const data = await res.json();
        if (res.ok) {
          login(data.user, data.token);
          router.push("/");
        } else if (res.status === 403 && data.requiresVerification) {
          setAuthSuccess(data.message);
          setShowOTPVerification(true);
        } else {
          setAuthError(data.message);
        }
      }
    } catch (err: any) {
      setAuthError("Network error. Make sure backend is running.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setAuthLoading(true);

    try {
      const res = await fetch("http://localhost:5000/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, otp: authOTP }),
      });

      const data = await res.json();
      if (res.ok) {
        login(data.user, data.token);
        router.push("/");
      } else {
        setAuthError(data.message);
      }
    } catch (err) {
      setAuthError("Failed to verify OTP.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleMockLogin = async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("http://localhost:5000/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `${authEmail || "jane.doe"}@gmail.com`,
          name: authName || "Jane Doe",
          googleId: "g_" + Math.random().toString(),
          imageUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        login(data.user, data.token);
        router.push("/");
      } else {
        setAuthError(data.message);
      }
    } catch (err) {
      setAuthError("Failed mock Google Login.");
    } finally {
      setAuthLoading(false);
    }
  };

  // Order Operations
  const handleCancelOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    try {
      const res = await fetch(`http://localhost:5000/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        alert("Order cancelled successfully.");
        // Refresh orders list
        const refreshed = orders.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: "cancelled",
              paymentStatus: "refunded",
            };
          }
          return o;
        });
        setOrders(refreshed);
        setSelectedOrder(null);
      } else {
        const d = await res.json();
        alert(d.message);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleReturnOrder = async (orderId: string) => {
    if (!confirm("Confirm schedule return pickup? Amount will refund to wallet.")) return;
    try {
      const res = await fetch(`http://localhost:5000/api/orders/${orderId}/return`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        alert("Return schedule created.");
        const refreshed = orders.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: "returned",
              paymentStatus: "refunded",
            };
          }
          return o;
        });
        setOrders(refreshed);
        setSelectedOrder(null);
      } else {
        const d = await res.json();
        alert(d.message);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDownloadInvoice = (orderId: string, sellerId: string) => {
    // Open printable simulated invoice template in a new window
    window.open(`http://localhost:5000/api/seller/orders/${orderId}/invoice?Authorization=Bearer ${token}`, "_blank");
  };

  // Toggle Brands filter helper
  const handleBrandChange = (brand: string) => {
    if (selectedBrands.includes(brand)) {
      setSelectedBrands(selectedBrands.filter((b) => b !== brand));
    } else {
      setSelectedBrands([...selectedBrands, brand]);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full">
        
        {/* VIEW 1: AUTHENTICATION (Login / Registration) */}
        {isAuthView && (
          <div className="mx-auto max-w-md rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-2xl">
            <h2 className="font-outfit text-2xl font-black text-center text-zinc-900 dark:text-white">
              {showOTPVerification
                ? "Verify OTP"
                : isSignUp
                ? "Create Account"
                : "Welcome Back"}
            </h2>
            <p className="mt-2 text-center text-xs text-zinc-400">
              {showOTPVerification
                ? `Enter verification code sent to ${authEmail}`
                : isSignUp
                ? "Join StepLux and earn reward points on sign-up"
                : "Enter credentials or authenticate with OTP bypass"}
            </p>

            {authError && (
              <div className="mt-4 rounded-xl bg-red-500/10 p-3 text-xs font-semibold text-red-500 border border-red-500/20">
                {authError}
              </div>
            )}
            {authSuccess && (
              <div className="mt-4 rounded-xl bg-green-500/10 p-3 text-xs font-semibold text-green-500 border border-green-500/20">
                {authSuccess}
              </div>
            )}

            {showOTPVerification ? (
              <form onSubmit={handleOTPVerify} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">6-Digit Verification Code</label>
                  <input
                    type="text"
                    required
                    value={authOTP}
                    onChange={(e) => setAuthOTP(e.target.value)}
                    placeholder="Enter 123456"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm focus:border-purple-500 focus:outline-none dark:text-white font-mono text-center tracking-widest text-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full flex justify-center items-center rounded-xl bg-purple-600 py-3 text-sm font-bold text-white hover:bg-purple-700 transition-colors"
                >
                  {authLoading ? <Loader2 size={16} className="animate-spin" /> : "Verify & Log In"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
                {isSignUp && (
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Jane Doe"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="jane@gmail.com"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">Password</label>
                  <input
                    type="password"
                    required
                    value={authPass}
                    onChange={(e) => setAuthPass(e.target.value)}
                    placeholder="Enter password"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
                  />
                </div>
                {isSignUp && (
                  <div>
                    <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">Referral Code (Optional)</label>
                    <input
                      type="text"
                      value={authRefCode}
                      onChange={(e) => setAuthRefCode(e.target.value)}
                      placeholder="e.g. SLABC12"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm focus:border-purple-500 focus:outline-none dark:text-white"
                    />
                  </div>
                )}
                
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full flex justify-center items-center rounded-xl bg-purple-600 py-3 text-sm font-bold text-white hover:bg-purple-700 transition-colors"
                >
                  {authLoading ? <Loader2 size={16} className="animate-spin" /> : isSignUp ? "Sign Up" : "Log In"}
                </button>

                <div className="relative my-4 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-200 dark:border-zinc-800"></div></div>
                  <span className="relative bg-white dark:bg-zinc-900 px-3 text-[10px] uppercase font-bold text-zinc-400">Or bypass via</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleGoogleMockLogin}
                    className="flex items-center justify-center space-x-2 rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-bold hover:bg-zinc-50 dark:hover:bg-zinc-950"
                  >
                    <span>Google Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthEmail(isSignUp ? "new.seller@nike.com" : "nike.store@nike.com");
                      setAuthPass("seller123");
                      setIsSignUp(false);
                      setAuthSuccess("Developer shortcut loaded. Click Log In.");
                    }}
                    className="flex items-center justify-center space-x-2 rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-bold hover:bg-zinc-50 dark:hover:bg-zinc-950 text-purple-500"
                  >
                    <span>Developer Vendor</span>
                  </button>
                </div>

                <p className="mt-4 text-center text-xs text-zinc-400">
                  {isSignUp ? "Already have an account?" : "New to StepLux?"}{" "}
                  <button
                    type="button"
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="font-bold text-purple-500 hover:underline"
                  >
                    {isSignUp ? "Log In" : "Sign Up"}
                  </button>
                </p>
              </form>
            )}
          </div>
        )}

        {/* VIEW 2: ORDERS & TRACKING */}
        {isOrdersView && (
          <div>
            <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white mb-6">
              My Orders & Returns
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Order List */}
              <div className="lg:col-span-1 space-y-4">
                {orders.length === 0 ? (
                  <div className="text-center py-12 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-400 text-xs">
                    No order records found.
                  </div>
                ) : (
                  orders.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => setSelectedOrder(o)}
                      className={`w-full text-left rounded-3xl border p-5 transition-all ${
                        selectedOrder?.id === o.id
                          ? "border-purple-500 bg-purple-500/5 shadow-lg"
                          : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-zinc-800 dark:text-zinc-200">{o.id}</span>
                        <span className="text-[10px] rounded px-2 py-0.5 font-bold uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-400">
                          {o.status}
                        </span>
                      </div>
                      <p className="mt-2 text-[10px] text-zinc-400">Placed on: {new Date(o.createdAt).toLocaleDateString()}</p>
                      
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-xs text-zinc-400">{o.items.length} Item(s)</span>
                        <span className="text-sm font-black text-purple-500">₹{o.grandTotal}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>

              {/* Order Detail & Tracking Timeline */}
              <div className="lg:col-span-2">
                {selectedOrder ? (
                  <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-6 shadow-xl">
                    <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
                      <div>
                        <h3 className="font-outfit text-lg font-black text-zinc-900 dark:text-white">Order Details</h3>
                        <p className="text-[10px] text-zinc-400">Transaction ID: {selectedOrder.id}</p>
                      </div>
                      <div className="flex space-x-2">
                        {selectedOrder.status === "delivered" && (
                          <button
                            onClick={() => handleReturnOrder(selectedOrder.id)}
                            className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-500/10"
                          >
                            Return Order
                          </button>
                        )}
                        {selectedOrder.status !== "delivered" && selectedOrder.status !== "cancelled" && (
                          <button
                            onClick={() => handleCancelOrder(selectedOrder.id)}
                            className="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-500/10"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Items Purchased */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">Items</h4>
                      <div className="space-y-4">
                        {selectedOrder.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between border-b border-zinc-50 dark:border-zinc-800/50 pb-3">
                            <div className="flex items-center space-x-3">
                              <img src={item.image} alt={item.name} className="h-12 w-12 rounded-lg object-cover" />
                              <div>
                                <h5 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{item.name}</h5>
                                <p className="text-[10px] text-zinc-400">Size: {item.size} | Color: {item.color} | Qty: {item.quantity}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-xs font-black text-zinc-800 dark:text-zinc-200">₹{item.price * item.quantity}</span>
                              <button
                                onClick={() => handleDownloadInvoice(selectedOrder.id, item.sellerId)}
                                className="block mt-1 text-[10px] font-bold text-purple-500 hover:underline flex items-center justify-end"
                              >
                                <Receipt size={10} className="mr-0.5" /> GST Invoice
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Timeline Tracker */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">Tracking Timeline</h4>
                      <div className="relative border-l border-zinc-200 dark:border-zinc-800 pl-4 ml-2 space-y-4">
                        {selectedOrder.timeline.map((event, idx) => (
                          <div key={idx} className="relative">
                            <span className="absolute -left-[21px] top-1 flex h-2 w-2 rounded-full bg-purple-500"></span>
                            <h5 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{event.status}</h5>
                            <p className="text-[10px] text-zinc-400">{event.description}</p>
                            <p className="text-[9px] text-zinc-500 font-mono mt-0.5">{new Date(event.timestamp).toLocaleString()}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-12 text-center text-zinc-400 text-xs shadow-md">
                    Select an order from the list to track delivery and manage returns.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: PRODUCT CATALOG (Search, filter, wishlist, comparison) */}
        {!isAuthView && !isOrdersView && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            
            {/* Filter Sidebar */}
            <div className="lg:col-span-1 space-y-6">
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
                  <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 flex items-center">
                    <SlidersHorizontal size={16} className="mr-2 text-purple-500" /> Filters
                  </h3>
                  <button
                    onClick={() => {
                      setSelectedCategory("");
                      setSelectedBrands([]);
                      setMinPrice(0);
                      setMaxPrice(15000);
                      setSortBy("newest");
                    }}
                    className="text-[10px] font-bold text-purple-500 hover:underline"
                  >
                    Clear All
                  </button>
                </div>

                {/* Categories */}
                <div className="py-4 border-b border-zinc-50 dark:border-zinc-850">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-3">Categories</h4>
                  <div className="space-y-2 text-xs">
                    {["Sports", "Casual", "Formal", "Women", "Kids"].map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(selectedCategory === cat ? "" : cat)}
                        className={`w-full text-left px-2 py-1 rounded-lg transition-colors ${
                          selectedCategory === cat
                            ? "bg-purple-500/10 text-purple-500 font-bold"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brands */}
                <div className="py-4 border-b border-zinc-50 dark:border-zinc-850">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-3">Brands</h4>
                  <div className="space-y-2 text-xs">
                    {["Nike", "Adidas", "Metro", "KHBD"].map((brand) => (
                      <label key={brand} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBrands.includes(brand)}
                          onChange={() => handleBrandChange(brand)}
                          className="rounded border-zinc-300 text-purple-600 focus:ring-purple-500"
                        />
                        <span>{brand}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Price range */}
                <div className="py-4">
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-3">Max Price: ₹{maxPrice}</h4>
                  <input
                    type="range"
                    min="0"
                    max="15000"
                    step="500"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(parseInt(e.target.value))}
                    className="w-full accent-purple-600"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-2">
                    <span>₹0</span>
                    <span>₹15000+</span>
                  </div>
                </div>
              </div>

              {/* Wishlist Sidebar Display */}
              {wishlist.length > 0 && (
                <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-4 flex items-center">
                    <Heart size={14} className="text-red-500 mr-2" fill="currentColor" /> Wishlist ({wishlist.length})
                  </h4>
                  <div className="space-y-3">
                    {wishlist.map((item) => (
                      <div key={item.productId} className="flex items-center space-x-3 border-b border-zinc-50 dark:border-zinc-800/50 pb-2">
                        <img src={item.image} alt={item.name} className="h-10 w-10 rounded-lg object-cover" />
                        <div className="flex-1 min-w-0">
                          <h5 className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200 truncate">
                            <Link href={`/products/${item.productId}`}>{item.name}</Link>
                          </h5>
                          <span className="text-xs font-black text-purple-500">₹{item.price}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Product Grid & Compare Bar */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4 shadow-md">
                <span className="text-xs font-medium text-zinc-500">{products.length} Products Found</span>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-zinc-400">Sort By:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs focus:outline-none dark:text-white"
                  >
                    <option value="newest">Newest Arrivals</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="rating">Top Rated</option>
                  </select>
                </div>
              </div>

              {/* Loader */}
              {loadingProducts ? (
                <div className="flex justify-center items-center py-20">
                  <Loader2 size={36} className="animate-spin text-purple-500" />
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-20 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-400 text-sm">
                  No products match selected filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="group relative rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all"
                    >
                      <Link href={`/products/${p.id}`} className="block h-48 w-full relative bg-zinc-100 dark:bg-zinc-950 overflow-hidden">
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>

                      <div className="p-4">
                        <p className="text-[10px] uppercase font-bold text-zinc-400">{p.brand}</p>
                        <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 mt-1 line-clamp-1">
                          <Link href={`/products/${p.id}`}>{p.name}</Link>
                        </h3>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs font-black text-zinc-950 dark:text-white">₹{p.price}</span>
                          <div className="flex items-center space-x-1">
                            {/* Compare Toggle Button */}
                            <button
                              onClick={() => toggleComparison(p.id)}
                              className={`rounded-full p-1.5 transition-colors ${
                                comparison.includes(p.id)
                                  ? "bg-purple-500 text-white"
                                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-zinc-900"
                              }`}
                              title="Compare Product"
                            >
                              <GitCompare size={12} />
                            </button>
                            {/* Wishlist Toggle Button */}
                            <button
                              onClick={() => toggleWishlist(p)}
                              className={`rounded-full p-1.5 transition-colors ${
                                wishlist.some((w) => w.productId === p.id)
                                  ? "bg-red-500 text-white"
                                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-zinc-900"
                              }`}
                              title="Wishlist"
                            >
                              <Heart size={12} fill={wishlist.some((w) => w.productId === p.id) ? "currentColor" : "none"} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Comparison Drawer Launcher Bar */}
      {comparison.length > 0 && (
        <div className="fixed bottom-6 left-6 z-50 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-3 shadow-2xl flex items-center space-x-4">
          <span className="text-xs font-bold">{comparison.length} Compare Selected</span>
          <button
            onClick={() => setCompareDetailOpen(true)}
            className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-700 transition-all"
          >
            Compare Now
          </button>
        </div>
      )}

      {/* Comparison Detail Modal Screen */}
      {compareDetailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-4xl rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl">
            <button
              onClick={() => setCompareDetailOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X size={20} />
            </button>

            <h3 className="font-outfit text-lg font-black text-zinc-900 dark:text-white mb-6">Compare Footwear Specs</h3>

            <div className="grid grid-cols-3 gap-6">
              {compareProductsList.map((p) => (
                <div key={p.id} className="border border-zinc-100 dark:border-zinc-850 rounded-2xl p-4 text-xs space-y-4">
                  <img src={p.images[0]} alt={p.name} className="h-28 w-full object-cover rounded-xl bg-zinc-50" />
                  <h4 className="font-bold text-sm text-zinc-900 dark:text-white line-clamp-1">{p.name}</h4>
                  <div><b>Brand:</b> {p.brand}</div>
                  <div><b>Price:</b> ₹{p.price}</div>
                  <div><b>Category:</b> {p.category} ({p.subcategory})</div>
                  <div><b>Rating:</b> {p.rating} / 5.0</div>
                  <div><b>Sizes:</b> {p.sizes.join(", ")}</div>
                  <div><b>Colors:</b> {p.colors.join(", ")}</div>
                  <div><b>Stock Status:</b> {p.stock > 0 ? "In Stock" : "Out of Stock"}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Chatbot />
      <Footer />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}>
      <ProductsContent />
    </Suspense>
  );
}
