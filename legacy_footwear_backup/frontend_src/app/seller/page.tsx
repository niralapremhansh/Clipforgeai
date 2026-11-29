"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Chatbot from "../../components/Chatbot";
import { useGlobalState } from "../../context/StateContext";
import {
  TrendingUp,
  Package,
  ShoppingBag,
  DollarSign,
  Plus,
  FileSpreadsheet,
  Upload,
  Calendar,
  Sparkles,
  RefreshCw,
  Clock,
  ArrowUpRight,
  UserCheck,
  CheckCircle,
  AlertCircle,
  Tag,
  Share2,
  Lock,
  Loader2
} from "lucide-react";

interface SellerProfile {
  id: string;
  storeName: string;
  companyName: string;
  storeDescription: string;
  gstin: string;
  businessAddress: string;
  status: "pending" | "approved" | "suspended";
}

interface SellerStats {
  totalSales: number;
  totalEarnings: number;
  pendingPayout: number;
  productsCount: number;
  ordersCount: number;
  itemsSold: number;
}

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  stock: number;
  rating: number;
  status: string;
}

interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size: number;
  color: string;
  status: string;
}

interface Order {
  id: string;
  customerEmail: string;
  items: OrderItem[];
  grandTotal: number;
  status: string;
  createdAt: string;
}

export default function SellerPage() {
  const router = useRouter();
  const { user, token, refreshWallet } = useGlobalState();

  // Onboarding Form State
  const [companyName, setCompanyName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeDesc, setStoreDesc] = useState("");
  const [gstin, setGstin] = useState("");
  const [bizAddress, setBizAddress] = useState("");
  const [bankAccountNo, setBankAccountNo] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [onboardLoading, setOnboardLoading] = useState(false);
  const [onboardSuccess, setOnboardSuccess] = useState("");
  const [onboardError, setOnboardError] = useState("");

  // Dashboard State
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [salesHistory, setSalesHistory] = useState<{ date: string; amount: number }[]>([]);
  const [salesForecast, setSalesForecast] = useState<{ date: string; forecastedAmount: number }[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);

  // Tabs
  const [activeTab, setActiveTab] = useState<"overview" | "products" | "orders" | "csv" | "coupons" | "ads">("overview");

  // Product Create Form
  const [prodName, setProdName] = useState("");
  const [prodBrand, setProdBrand] = useState("");
  const [prodCategory, setProdCategory] = useState("Sports");
  const [prodSubcategory, setProdSubcategory] = useState("Running");
  const [prodDesc, setProdDesc] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodStock, setProdStock] = useState("");
  const [prodImage, setProdImage] = useState("");
  const [aiHelperLoading, setAiHelperLoading] = useState(false);
  const [createSuccess, setCreateSuccess] = useState("");

  // CSV Bulk upload
  const [csvText, setCsvText] = useState("");
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvSuccess, setCsvSuccess] = useState("");

  // Coupons state
  const [coupons, setCoupons] = useState<any[]>([]);
  const [cCode, setCCode] = useState("");
  const [cDiscount, setCDiscount] = useState("");
  const [cExpiry, setCExpiry] = useState("7");
  
  // Sponsored ads
  const [adProdId, setAdProdId] = useState("");
  const [adBudget, setAdBudget] = useState("");

  useEffect(() => {
    if (!token) {
      router.push("/products?auth=true");
      return;
    }

    const loadSellerData = async () => {
      setLoadingDashboard(true);
      try {
        const res = await fetch("http://localhost:5000/api/seller/dashboard", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setSellerProfile(data.seller);
          setStats(data.stats);
          setSalesHistory(data.salesHistory);
          setSalesForecast(data.forecast);
          
          // Load products
          const resProd = await fetch("http://localhost:5000/api/seller/products", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resProd.ok) setProducts(await resProd.json());

          // Load orders
          const resOrd = await fetch("http://localhost:5000/api/seller/orders", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resOrd.ok) setOrders(await resOrd.json());

          // Load coupons
          const resCoup = await fetch("http://localhost:5000/api/seller/coupons", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resCoup.ok) setCoupons(await resCoup.json());
        } else if (res.status === 404) {
          // Not registered yet
          setSellerProfile(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingDashboard(false);
      }
    };

    loadSellerData();
  }, [token, router]);

  // Handle Onboarding submission
  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError("");
    setOnboardSuccess("");
    setOnboardLoading(true);

    try {
      const res = await fetch("http://localhost:5000/api/seller/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          companyName,
          storeName,
          storeDescription: storeDesc,
          gstin,
          businessAddress: bizAddress,
          bankAccount: {
            accountNumber: bankAccountNo,
            ifsc: bankIfsc,
            holderName: companyName,
          },
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setOnboardSuccess(data.message);
        setSellerProfile(data.seller);
      } else {
        setOnboardError(data.message);
      }
    } catch (err) {
      setOnboardError("Onboarding submission failed.");
    } finally {
      setOnboardLoading(false);
    }
  };

  // Generate AI Description helper
  const handleGenerateAIDescription = async () => {
    if (!prodName || !prodBrand) {
      alert("Please enter product name and brand first.");
      return;
    }
    setAiHelperLoading(true);
    try {
      const res = await fetch("http://localhost:5000/api/products/generate-description", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: prodName, brand: prodBrand, category: prodCategory }),
      });
      if (res.ok) {
        const data = await res.json();
        setProdDesc(data.description);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAiHelperLoading(false);
    }
  };

  // Add listing submit
  const handleCreateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateSuccess("");
    try {
      const res = await fetch("http://localhost:5000/api/seller/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: prodName,
          brand: prodBrand,
          category: prodCategory,
          subcategory: prodSubcategory,
          description: prodDesc,
          price: prodPrice,
          stock: prodStock,
          images: prodImage ? [prodImage] : undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setProducts((prev) => [data.product, ...prev]);
        setCreateSuccess("Product created successfully! Vetting is pending.");
        // clear form
        setProdName("");
        setProdBrand("");
        setProdDesc("");
        setProdPrice("");
        setProdStock("");
        setProdImage("");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Ship Order item
  const handleShipOrder = async (orderId: string) => {
    try {
      const res = await fetch(`http://localhost:5000/api/seller/orders/${orderId}/ship`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "shipped" }),
      });

      if (res.ok) {
        alert("Marked as Shipped!");
        const refreshed = orders.map((o) => {
          if (o.id === orderId) {
            return {
              ...o,
              status: "shipped",
            };
          }
          return o;
        });
        setOrders(refreshed);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Submit bulk CSV
  const handleCSVUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvSuccess("");
    setCsvLoading(true);
    try {
      const res = await fetch("http://localhost:5000/api/seller/products/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ csvText }),
      });
      if (res.ok) {
        const data = await res.json();
        setCsvSuccess(data.message);
        setCsvText("");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCsvLoading(false);
    }
  };

  // Submit coupon
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:5000/api/seller/coupons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: cCode,
          discountPercent: cDiscount,
          expiryDays: cExpiry,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCoupons((prev) => [data.coupon, ...prev]);
        setCCode("");
        setCDiscount("");
        alert("Store coupon created!");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Setup Sponsored Ad
  const handleSetupAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:5000/api/seller/ads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: adProdId,
          budget: adBudget,
        }),
      });
      if (res.ok) {
        alert("Sponsored Ad enabled. Product will be highlighted on Home page!");
        setAdProdId("");
        setAdBudget("");
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loadingDashboard) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex justify-center items-center">
          <Loader2 size={36} className="animate-spin text-purple-500" />
        </div>
        <Footer />
      </div>
    );
  }

  // 1. ONBOARDING SCREEN
  if (!sellerProfile) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
        <Navbar />
        <main className="flex-1 mx-auto max-w-2xl px-4 py-12 w-full">
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-2xl space-y-6">
            <div className="text-center">
              <UserCheck size={48} className="mx-auto text-purple-500 mb-4" />
              <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white">Become a Verified Seller</h2>
              <p className="text-xs text-zinc-400 mt-2">Submit your trade entity and bank account info to get verified. Once verified, you can list products, configure sponsored ads, and track payouts.</p>
            </div>

            {onboardError && <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-500 font-semibold">{onboardError}</div>}
            {onboardSuccess && <div className="rounded-xl bg-green-500/10 border border-green-500/20 p-3 text-xs text-green-500 font-semibold">{onboardSuccess}</div>}

            <form onSubmit={handleOnboardSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Company Legal Name</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Nike Retail India Pvt Ltd"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">GSTIN Certificate ID</label>
                  <input
                    type="text"
                    required
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="07AAAAA1111A1Z1"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Merchant Store Name</label>
                  <input
                    type="text"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="Nike India Store"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Store Brief Description</label>
                  <input
                    type="text"
                    value={storeDesc}
                    onChange={(e) => setStoreDesc(e.target.value)}
                    placeholder="Official retail outlet for Nike brand..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase">Corporate Business Address</label>
                <input
                  type="text"
                  required
                  value={bizAddress}
                  onChange={(e) => setBizAddress(e.target.value)}
                  placeholder="Street details, City, Pin state"
                  className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                />
              </div>

              <div className="border-t border-zinc-150 dark:border-zinc-800 pt-4">
                <h4 className="font-bold text-zinc-900 dark:text-zinc-200 mb-3">Bank Settlement Account</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Account Number</label>
                    <input
                      type="text"
                      required
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      placeholder="91827364519"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">IFSC Routing Code</label>
                    <input
                      type="text"
                      required
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value)}
                      placeholder="HDFC0000123"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={onboardLoading}
                className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 transition-all flex justify-center items-center"
              >
                {onboardLoading ? <Loader2 size={16} className="animate-spin" /> : "Submit Merchant Registration"}
              </button>
            </form>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // 2. REGISTRATION SUBMITTED PENDING SCREEN
  if (sellerProfile && sellerProfile.status === "pending") {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
        <Navbar />
        <main className="flex-1 mx-auto max-w-md px-4 py-20 text-center space-y-6">
          <div className="flex justify-center text-amber-500 animate-pulse">
            <Clock size={64} />
          </div>
          <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white">Review In Progress</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Your application for store <b>{sellerProfile.storeName}</b> (GSTIN: {sellerProfile.gstin}) is undergoing compliance audit by StepLux admins. Approval takes 24 hours.
          </p>
          <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 text-xs text-amber-500 font-semibold flex items-center justify-center space-x-2">
            <AlertCircle size={16} />
            <span>Shortcut: Log in as Admin to approve this merchant profile instantly.</span>
          </div>
          <button onClick={() => router.push("/")} className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 py-3 text-xs font-bold hover:bg-zinc-200">
            Return to Marketplace
          </button>
        </main>
        <Footer />
      </div>
    );
  }

  // 3. MAIN SELLER DASHBOARD PANEL
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 transition-colors">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <div className="flex items-center space-x-2">
            <span className="font-outfit font-black text-zinc-800 dark:text-white">{sellerProfile.storeName}</span>
            <span className="text-[9px] rounded-full px-2 py-0.5 font-bold uppercase bg-green-500/10 text-green-500 border border-green-500/20">
              Verified Merchant
            </span>
          </div>

          <div className="flex space-x-4 text-xs font-bold text-zinc-400">
            <button
              onClick={() => setActiveTab("overview")}
              className={`pb-1 border-b-2 ${activeTab === "overview" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`pb-1 border-b-2 ${activeTab === "products" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Listings ({products.length})
            </button>
            <button
              onClick={() => setActiveTab("orders")}
              className={`pb-1 border-b-2 ${activeTab === "orders" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Fulfillments ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab("csv")}
              className={`pb-1 border-b-2 ${activeTab === "csv" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              CSV Bulk
            </button>
            <button
              onClick={() => setActiveTab("coupons")}
              className={`pb-1 border-b-2 ${activeTab === "coupons" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Coupons
            </button>
            <button
              onClick={() => setActiveTab("ads")}
              className={`pb-1 border-b-2 ${activeTab === "ads" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Ads
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        
        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && stats && (
          <div className="space-y-8">
            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Sales", val: `₹${stats.totalSales}`, icon: <DollarSign size={20} className="text-purple-500" /> },
                { label: "Commission Ded.", val: `12%`, icon: <TrendingUp size={20} className="text-blue-500" /> },
                { label: "Pending Payout", val: `₹${stats.pendingPayout}`, icon: <Clock size={20} className="text-amber-500" /> },
                { label: "Active Listings", val: stats.productsCount, icon: <Package size={20} className="text-emerald-500" /> }
              ].map((kpi, idx) => (
                <div key={idx} className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-zinc-400">{kpi.label}</span>
                    <div className="p-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950">{kpi.icon}</div>
                  </div>
                  <p className="font-outfit text-xl font-black text-zinc-900 dark:text-white">{kpi.val}</p>
                </div>
              ))}
            </div>

            {/* Sales Chart & AI Forecast */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* SVG-based Sales Chart */}
              <div className="lg:col-span-2 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Weekly Revenue Timeline</h3>
                
                <div className="h-64 w-full flex items-end justify-between px-2 pt-6 border-b border-l border-zinc-100 dark:border-zinc-800 relative">
                  {/* Inline visual representation */}
                  {salesHistory.map((day, idx) => {
                    const height = `${(day.amount / 50000) * 100}%`;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                        <div style={{ height }} className="w-8 rounded-t bg-gradient-to-t from-purple-600 to-indigo-500 hover:from-purple-500 hover:to-indigo-400 transition-all cursor-pointer relative">
                          <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 scale-0 group-hover:scale-100 transition-all rounded bg-zinc-900 text-[9px] text-white px-1.5 py-0.5 font-bold shadow-md whitespace-nowrap">
                            ₹{day.amount}
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-500 mt-2">{day.date}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AI Forecasting panel */}
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center">
                  <Sparkles size={14} className="text-purple-500 mr-1.5 animate-pulse" /> AI Sales Forecast (Q3)
                </h3>
                <p className="text-[10px] leading-relaxed text-zinc-400">Autoregression engine forecasting sales trends for store listings.</p>
                
                <div className="space-y-4 mt-6">
                  {salesForecast.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs border-b border-zinc-50 dark:border-zinc-850 pb-2 last:border-0">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">{item.date}</span>
                      <span className="font-mono font-bold text-purple-500 flex items-center">
                        ₹{item.forecastedAmount} <ArrowUpRight size={12} className="ml-1 text-green-500" />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCT MANAGER (List & Create Product) */}
        {activeTab === "products" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Create Product Form */}
            <div className="lg:col-span-1 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-4">
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">Add Product Listing</h3>
              
              {createSuccess && <div className="rounded-xl bg-green-500/10 border border-green-500/20 p-3 text-xs text-green-500 font-semibold">{createSuccess}</div>}

              <form onSubmit={handleCreateProductSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Product Name</label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Nike Air Zoom"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Brand</label>
                    <input
                      type="text"
                      required
                      value={prodBrand}
                      onChange={(e) => setProdBrand(e.target.value)}
                      placeholder="Nike"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Category</label>
                    <select
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    >
                      <option value="Sports">Sports</option>
                      <option value="Casual">Casual</option>
                      <option value="Formal">Formal</option>
                      <option value="Women">Women</option>
                      <option value="Kids">Kids</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Price (INR)</label>
                    <input
                      type="number"
                      required
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="4999"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Initial Stock</label>
                    <input
                      type="number"
                      required
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      placeholder="30"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Image URL</label>
                  <input
                    type="text"
                    value={prodImage}
                    onChange={(e) => setProdImage(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center">
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Description</label>
                    <button
                      type="button"
                      onClick={handleGenerateAIDescription}
                      disabled={aiHelperLoading}
                      className="text-[9px] font-bold text-purple-500 hover:underline flex items-center"
                    >
                      <Sparkles size={10} className="mr-0.5 animate-spin" /> Generate via AI
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Provide description pitch..."
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 transition-colors flex justify-center items-center space-x-1.5"
                >
                  <Plus size={14} />
                  <span>Publish Product</span>
                </button>
              </form>
            </div>

            {/* List Listings */}
            <div className="lg:col-span-2 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm overflow-hidden">
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4">Active Listings</h3>
              
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                {products.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-12">No products added. Use the creator panel to list your first pair.</p>
                ) : (
                  products.map((p) => (
                    <div key={p.id} className="flex justify-between items-center text-xs border-b border-zinc-50 dark:border-zinc-850 pb-3 last:border-0 last:pb-0">
                      <div>
                        <h4 className="font-bold text-zinc-900 dark:text-zinc-200">{p.name}</h4>
                        <p className="text-[10px] text-zinc-400">Brand: {p.brand} | Category: {p.category}</p>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                          p.status === "approved"
                            ? "bg-green-500/10 text-green-500"
                            : "bg-amber-500/10 text-amber-500"
                        }`}>
                          {p.status || "pending"}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-purple-500">₹{p.price}</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">Stock: {p.stock} units</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ORDER FULFILLMENT */}
        {activeTab === "orders" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm">
            <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4">Customer Orders & Logistics Fulfillment</h3>
            
            <div className="space-y-6">
              {orders.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-12">No sales matching your listings recorded.</p>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="border border-zinc-100 dark:border-zinc-850 rounded-2xl p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-50 dark:border-zinc-800 pb-3">
                      <div>
                        <span className="font-bold text-zinc-900 dark:text-white">Order: {o.id}</span>
                        <p className="text-[10px] text-zinc-400">Buyer: {o.customerEmail}</p>
                      </div>
                      <div className="flex space-x-2">
                        {o.status === "pending" && (
                          <button
                            onClick={() => handleShipOrder(o.id)}
                            className="rounded-lg bg-purple-600 px-3 py-1.5 font-bold text-white hover:bg-purple-700"
                          >
                            Mark As Shipped
                          </button>
                        )}
                        <span className="px-2.5 py-1 rounded bg-zinc-50 dark:bg-zinc-950 font-bold uppercase tracking-widest text-[9px]">
                          {o.status}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {o.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[11px]">
                          <span>{item.name} (Size: {item.size} | Qty: {item.quantity})</span>
                          <span className="font-black text-purple-500">₹{item.price * item.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CSV BULK PRODUCTS UPLOADER */}
        {activeTab === "csv" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-6">
            <div>
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">Bulk Listing CSV Importer</h3>
              <p className="text-xs text-zinc-400 mt-1">Paste standard comma-separated product strings to queue multiple listings simultaneously. Follow the schema formatting exactly.</p>
            </div>

            {csvSuccess && <div className="rounded-xl bg-green-500/10 border border-green-500/20 p-3 text-xs text-green-500 font-semibold">{csvSuccess}</div>}

            <form onSubmit={handleCSVUpload} className="space-y-4">
              <div className="text-[10px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 font-mono leading-relaxed text-zinc-400">
                CSV Headers: Name,Brand,Category,Subcategory,Description,Price,OldPrice,ImageUrl,Stock <br/>
                Example: <br/>
                "Nike Joyride Dual Run","Nike","Sports","Running","Mesh upper running sneaker",7999,9999,"https://images.unsplash.com/photo-1542291026-7eec264c27ff",40
              </div>

              <textarea
                rows={8}
                required
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder='Paste csv lines here...'
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-xs focus:outline-none focus:border-purple-500 font-mono"
              />

              <button
                type="submit"
                disabled={csvLoading}
                className="rounded-xl bg-purple-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-purple-700 flex items-center space-x-1"
              >
                {csvLoading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>Import & Queue Listings</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 5: COUPONS */}
        {activeTab === "coupons" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-4">
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">Create Merchant Coupon</h3>
              <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Coupon Code</label>
                  <input
                    type="text"
                    required
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value)}
                    placeholder="e.g. NIKEOFF20"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Discount Percent (%)</label>
                  <input
                    type="number"
                    required
                    value={cDiscount}
                    onChange={(e) => setCDiscount(e.target.value)}
                    placeholder="20"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                  />
                </div>
                <button type="submit" className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 flex justify-center items-center space-x-1">
                  <Tag size={14} />
                  <span>Activate Coupon</span>
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md">
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4">Active Coupons</h3>
              <div className="space-y-3">
                {coupons.map((c) => (
                  <div key={c.id} className="flex justify-between items-center text-xs border-b border-zinc-50 dark:border-zinc-850 pb-2">
                    <span className="font-mono font-bold uppercase text-purple-500">{c.code}</span>
                    <span className="font-semibold text-zinc-300">{c.discountPercent}% Discount</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: SPONSORED ADS */}
        {activeTab === "ads" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md max-w-lg space-y-6">
            <div>
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">Merchant Ads Manager</h3>
              <p className="text-xs text-zinc-400 mt-1">Bid and sponsor your products. Sponsored items will be highlighted on the main customer storefront carousel.</p>
            </div>

            <form onSubmit={handleSetupAd} className="space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase">Select product</label>
                <select
                  required
                  value={adProdId}
                  onChange={(e) => setAdProdId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                >
                  <option value="">-- Choose product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase">Daily Budget Bid (INR)</label>
                <input
                  type="number"
                  required
                  value={adBudget}
                  onChange={(e) => setAdBudget(e.target.value)}
                  placeholder="500"
                  className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
                />
              </div>

              <button type="submit" className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 flex justify-center items-center space-x-1">
                <Share2 size={14} />
                <span>Publish Sponsored Ad Campaign</span>
              </button>
            </form>
          </div>
        )}
      </main>

      <Chatbot />
      <Footer />
    </div>
  );
}
