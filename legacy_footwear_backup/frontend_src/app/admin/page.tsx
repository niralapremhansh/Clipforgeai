"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Chatbot from "../../components/Chatbot";
import { useGlobalState } from "../../context/StateContext";
import {
  ShieldAlert,
  Users,
  ShoppingBag,
  DollarSign,
  Cpu,
  Eye,
  Check,
  X,
  Lock,
  ListFilter,
  TrendingUp,
  AlertTriangle,
  FileText,
  Activity,
  UserX,
  Loader2
} from "lucide-react";

interface CounterStats {
  usersCount: number;
  sellersCount: number;
  productsCount: number;
  ordersCount: number;
  totalRevenue: number;
  commissionsEarned: number;
}

interface SystemHealth {
  cpuUsage: string;
  memoryUsage: string;
  responseTime: string;
  dbStatus: string;
  redisStatus: string;
}

interface FraudAlert {
  id: string;
  type: string;
  severity: "low" | "medium" | "high";
  message: string;
  timestamp: string;
}

interface AuditLog {
  id: string;
  actorEmail: string;
  action: string;
  details: string;
  timestamp: string;
}

interface Seller {
  id: string;
  storeName: string;
  companyName: string;
  gstin: string;
  status: "pending" | "approved" | "suspended";
}

interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  storeName: string;
  status: "pending" | "approved" | "rejected";
}

export default function AdminPage() {
  const router = useRouter();
  const { user, token } = useGlobalState();

  // Admin Data State
  const [counters, setCounters] = useState<CounterStats | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [fraudAlerts, setFraudAlerts] = useState<FraudAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [pendingProducts, setPendingProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Tabs
  const [activeTab, setActiveTab] = useState<"dashboard" | "sellers" | "products" | "fraud" | "logs">("dashboard");

  useEffect(() => {
    if (!token) {
      router.push("/products?auth=true");
      return;
    }

    const loadAdminData = async () => {
      setLoading(true);
      try {
        const res = await fetch("http://localhost:5000/api/admin/stats", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setCounters(data.counters);
          setSystemHealth(data.systemHealth);
          setFraudAlerts(data.fraudAlerts);
          setAuditLogs(data.auditLogs);

          // Fetch sellers
          const resSellers = await fetch("http://localhost:5000/api/admin/sellers", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resSellers.ok) setSellers(await resSellers.json());

          // Fetch pending products
          const resProducts = await fetch("http://localhost:5000/api/admin/products/pending", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resProducts.ok) setPendingProducts(await resProducts.json());
        } else if (res.status === 403) {
          alert("Forbidden. Admin access required.");
          router.push("/");
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadAdminData();
  }, [token, router]);

  // Seller Actions
  const handleVerifySeller = async (sellerId: string, status: "approved" | "suspended") => {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/sellers/${sellerId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        alert(`Seller is now ${status}.`);
        setSellers(sellers.map((s) => (s.id === sellerId ? { ...s, status } : s)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Product Actions
  const handleVetProduct = async (productId: string, status: "approved" | "rejected") => {
    try {
      const res = await fetch(`http://localhost:5000/api/admin/products/${productId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        alert(`Product status changed to ${status}.`);
        setPendingProducts(pendingProducts.filter((p) => p.id !== productId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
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

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex flex-col justify-center items-center space-y-4">
          <Lock size={48} className="text-red-500" />
          <h2 className="text-lg font-bold">Admin Console Restricted</h2>
          <p className="text-xs text-zinc-400">Please authenticate with an administrator credential to gain access.</p>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      {/* Tab Switcher Headers */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 transition-colors">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center justify-between h-14">
          <div className="flex items-center space-x-2">
            <ShieldAlert size={18} className="text-purple-500" />
            <span className="font-outfit font-black text-zinc-800 dark:text-white">Admin Console</span>
          </div>

          <div className="flex space-x-4 text-xs font-bold text-zinc-400">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`pb-1 border-b-2 ${activeTab === "dashboard" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Control Panel
            </button>
            <button
              onClick={() => setActiveTab("sellers")}
              className={`pb-1 border-b-2 ${activeTab === "sellers" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Merchants Approval ({sellers.filter((s) => s.status === "pending").length})
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`pb-1 border-b-2 ${activeTab === "products" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Product Vetting ({pendingProducts.length})
            </button>
            <button
              onClick={() => setActiveTab("fraud")}
              className={`pb-1 border-b-2 ${activeTab === "fraud" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Fraud Signals ({fraudAlerts.length})
            </button>
            <button
              onClick={() => setActiveTab("logs")}
              className={`pb-1 border-b-2 ${activeTab === "logs" ? "border-purple-500 text-purple-500" : "border-transparent hover:text-zinc-200"}`}
            >
              Audit logs
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        
        {/* TAB 1: CONTROL PANEL */}
        {activeTab === "dashboard" && counters && systemHealth && (
          <div className="space-y-8">
            
            {/* KPI Counter grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Marketplace GMV", val: `₹${counters.totalRevenue}`, icon: <DollarSign size={20} className="text-purple-500" /> },
                { label: "Platform Commissions", val: `₹${counters.commissionsEarned}`, icon: <TrendingUp size={20} className="text-blue-500" /> },
                { label: "Total Accounts", val: counters.usersCount, icon: <Users size={20} className="text-amber-500" /> },
                { label: "Vendor Stores", val: counters.sellersCount, icon: <ShoppingBag size={20} className="text-emerald-500" /> }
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

            {/* Telemetry Hardware Monitoring */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center">
                  <Cpu size={14} className="text-purple-500 mr-1.5" /> Hardware Server Telemetry
                </h3>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850">
                    <p className="text-[10px] text-zinc-400 uppercase">CPU load</p>
                    <p className="font-outfit text-lg font-black text-zinc-950 dark:text-white mt-1">{systemHealth.cpuUsage}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850">
                    <p className="text-[10px] text-zinc-400 uppercase">RAM allocations</p>
                    <p className="font-outfit text-lg font-black text-zinc-950 dark:text-white mt-1 truncate">{systemHealth.memoryUsage.split("(")[0]}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-850">
                    <p className="text-[10px] text-zinc-400 uppercase">Gateway latency</p>
                    <p className="font-outfit text-lg font-black text-zinc-950 dark:text-white mt-1">{systemHealth.responseTime}</p>
                  </div>
                </div>
              </div>

              {/* Db instances status */}
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center">
                  <Activity size={14} className="text-emerald-500 mr-1.5" /> Database health status
                </h3>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">PostgreSQL (Core Auth/Orders)</span>
                    <span className="font-bold text-emerald-500">Active</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">MongoDB (Products/Reviews)</span>
                    <span className="font-bold text-emerald-500">Active</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Redis (Caching/Sessions)</span>
                    <span className="font-bold text-emerald-500">Synced</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MERCHANTS APPROVAL */}
        {activeTab === "sellers" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm">
            <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 mb-6">Merchant Onboarding Approval Vetting</h3>
            
            <div className="space-y-4">
              {sellers.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-12">No vendor stores application queued.</p>
              ) : (
                sellers.map((s) => (
                  <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-50 dark:border-zinc-850 pb-4 gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-zinc-900 dark:text-white">{s.storeName} ({s.companyName})</h4>
                      <p className="text-[10px] text-zinc-400">GSTIN: {s.gstin} | Status: <b>{s.status}</b></p>
                    </div>

                    <div className="flex gap-2">
                      {s.status === "pending" && (
                        <>
                          <button
                            onClick={() => handleVerifySeller(s.id, "approved")}
                            className="rounded-lg bg-purple-600 px-3 py-1 text-xs font-bold text-white hover:bg-purple-700"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleVerifySeller(s.id, "suspended")}
                            className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs font-bold hover:bg-zinc-200"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PRODUCT VETTING */}
        {activeTab === "products" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm">
            <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 mb-6">Pending Products Approval Queue</h3>
            
            <div className="space-y-4">
              {pendingProducts.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-12">Product approvals queue is currently empty.</p>
              ) : (
                pendingProducts.map((p) => (
                  <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-50 dark:border-zinc-850 pb-4 gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-zinc-900 dark:text-white">{p.name}</h4>
                      <p className="text-[10px] text-zinc-400">Brand: {p.brand} | Store: {p.storeName} | Price: ₹{p.price}</p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleVetProduct(p.id, "approved")}
                        className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-700"
                      >
                        Approve listing
                      </button>
                      <button
                        onClick={() => handleVetProduct(p.id, "rejected")}
                        className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-bold hover:bg-zinc-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FRAUD SIGNALS MONITOR */}
        {activeTab === "fraud" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
            <div>
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">Fraud Detection System Alarms</h3>
              <p className="text-xs text-zinc-400 mt-1">Real-time heuristics tracking high-value transactions, billing velocity anomalies, and refund limits.</p>
            </div>

            <div className="space-y-4">
              {fraudAlerts.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-12">No suspicious activity metrics detected in current session.</p>
              ) : (
                fraudAlerts.map((alert) => (
                  <div key={alert.id} className="flex items-start space-x-3 border-b border-zinc-50 dark:border-zinc-850 pb-4 last:border-0 last:pb-0">
                    <AlertTriangle className={`flex-shrink-0 mt-0.5 ${
                      alert.severity === "high" ? "text-red-500 animate-bounce" : "text-amber-500"
                    }`} size={16} />
                    <div className="text-xs">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-zinc-850 dark:text-zinc-200">{alert.type}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                          alert.severity === "high" ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500"
                        }`}>{alert.severity}</span>
                      </div>
                      <p className="text-zinc-400 mt-1">{alert.message}</p>
                      <span className="text-[9px] text-zinc-500 font-mono block mt-1">{new Date(alert.timestamp).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SYSTEM AUDIT LOGS */}
        {activeTab === "logs" && (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
            <div>
              <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center">
                <FileText size={14} className="text-purple-500 mr-1.5" /> Immutable Audit Trail logs
              </h3>
              <p className="text-xs text-zinc-400 mt-1">Platform administrative logs recording roles mutation, storefront vetting, and config updates.</p>
            </div>

            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
              {auditLogs.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-12">Audit trail is currently empty.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="text-xs border-b border-zinc-50 dark:border-zinc-850 pb-3 last:border-0 last:pb-0">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-purple-500 uppercase font-mono text-[10px]">{log.action}</span>
                      <span className="font-mono text-[9px] text-zinc-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-zinc-400 mt-1">{log.details}</p>
                    <span className="text-[9px] text-zinc-500 mt-0.5 block">Actor: {log.actorEmail}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      <Chatbot />
      <Footer />
    </div>
  );
}
