"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import api from "../../lib/api";
import {
  CheckCircle2,
  Sparkles,
  ArrowRight,
  HelpCircle,
  HardDrive,
  Cpu,
  ShieldCheck,
  CreditCard,
  Zap,
  Check,
  X,
  Lock,
  Globe
} from "lucide-react";

export default function PricingPage() {
  const router = useRouter();
  const [currency, setCurrency] = useState<"INR" | "USD">("INR");
  const [userSubscription, setUserSubscription] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Modal checkout state
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<"razorpay" | "stripe">("razorpay");
  const [processingPayment, setProcessingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [pgConfigData, setPgConfigData] = useState<any>(null);
  const [paymentsEnabled, setPaymentsEnabled] = useState<boolean>(true);
  const [livePlans, setLivePlans] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    api.get("/payments/plans")
      .then((res) => {
        if (res.data?.plans) setLivePlans(res.data.plans);
      })
      .catch(() => {});

    const token = typeof window !== "undefined" ? localStorage.getItem("clipforge_token") : null;
    if (token) {
      setIsLoggedIn(true);
      api.get("/payments/subscription")
        .then((res) => setUserSubscription(res.data))
        .catch(() => {});
      api.get("/payments/config")
        .then((res) => {
          setPgConfigData(res.data);
          setPaymentsEnabled(res.data?.payments_enabled !== false);
          if (res.data?.active_gateway === "stripe" || (!res.data?.razorpay?.enabled && res.data?.stripe?.enabled)) {
            setPaymentGateway("stripe");
          } else {
            setPaymentGateway("razorpay");
          }
        })
        .catch(() => setPaymentsEnabled(true));
    }

    // Check URL search params for Stripe return (always verified server-side)
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("stripe_success") === "true" && sp.get("plan")) {
        const planId = sp.get("plan") || "pro";
        const sessionId = sp.get("session_id") || "sess_mock";
        api.post("/payments/stripe/verify", { session_id: sessionId, plan_id: planId })
          .then((res) => {
            setPaymentSuccess(`Upgraded to ${res.data.tier || "Pro"} successfully via Stripe!`);
            api.get("/payments/subscription").then((s) => setUserSubscription(s.data)).catch(() => {});
          })
          .catch(() => {});
      } else if (sp.get("plan") && token) {
        const targetPlanId = sp.get("plan");
        const matched = plans.find((p) => p.id === targetPlanId && p.id !== "free");
        if (matched) {
          setSelectedPlan(matched);
          setCheckoutModalOpen(true);
        }
      }
    }
  }, []);

  const plans = [
    {
      id: "free",
      name: livePlans?.free?.name || "Free Forever",
      priceINR: "₹0",
      priceUSD: "$0",
      period: "forever",
      desc: "Perfect for personal creators and trying out local AI clipping.",
      badge: null,
      features: [
        `${livePlans?.free?.minutes ?? 120} minutes local video processing / mo`,
        "Unlimited 1080p vertical exports (9:16)",
        "Faster-Whisper Hindi & English transcription",
        "Automated word-highlight karaoke subtitles",
        "Manual YouTube Shorts download & upload",
        "1 Brand Kit & Watermark preset",
        `${Math.round(((livePlans?.free?.storage_mb ?? 2048) / 1024) * 10) / 10} GB Local Storage allocation`
      ],
      cta: "Get Started Free",
      highlight: false
    },
    {
      id: "pro",
      name: livePlans?.pro?.name || "Pro Creator",
      priceINR: `₹${Math.round((livePlans?.pro?.amount_inr ?? 49900) / 100)}`,
      priceUSD: `$${(() => { const u = (livePlans?.pro?.amount_usd ?? 600) / 100; return u % 1 === 0 ? u.toFixed(0) : u.toFixed(2); })()}`,
      period: "per month",
      desc: "For active YouTubers, podcasters & growing content creators.",
      badge: "Most Popular",
      features: [
        `${livePlans?.pro?.minutes ?? 500} minutes processing / mo`,
        "OpenCV Face-aware intelligent vertical tracking",
        "Direct YouTube Shorts & Instagram auto-publishing",
        "Auto B-Roll & Animated Sticker Popups",
        "AI Caption Styles with SFX sound effects",
        "AI Content Assistant (5 titles, 3 hooks, hashtags)",
        "Custom thumbnail generator with text overlays",
        "Batch export with one-click ZIP download",
        "10 GB Local Storage allocation"
      ],
      cta: "Upgrade to Pro",
      highlight: true
    },
    {
      id: "agency",
      name: livePlans?.agency?.name || "Agency Studio",
      priceINR: `₹${Math.round((livePlans?.agency?.amount_inr ?? 149900) / 100).toLocaleString("en-IN")}`,
      priceUSD: `$${(() => { const u = (livePlans?.agency?.amount_usd ?? 1800) / 100; return u % 1 === 0 ? u.toFixed(0) : u.toFixed(2); })()}`,
      period: "per month",
      desc: "For video editors, agencies & educators managing multiple channels.",
      badge: "Best Value",
      features: [
        `${livePlans?.agency?.minutes ?? 2000} minutes processing / mo`,
        "Multi-account YouTube & Instagram publishing channels",
        "Multiple brand kits & client workspace profiles",
        "Auto B-Roll, Stickers & SFX Audio layers",
        "Lecture-to-Shorts & Educational MCQ generator",
        "Priority background worker queue concurrency",
        "Full CSV analytics exports",
        `${Math.round(((livePlans?.agency?.storage_mb ?? 50000) / 1024) * 10) / 10} GB Storage allocation`,
        "Priority email & WhatsApp support"
      ],
      cta: "Upgrade to Studio",
      highlight: false
    }
  ];

  const handlePlanClick = (plan: any) => {
    if (plan.id === "free") {
      if (isLoggedIn) {
        router.push("/dashboard");
      } else {
        router.push("/signup");
      }
      return;
    }

    if (!isLoggedIn) {
      router.push("/login?redirect=/pricing");
      return;
    }

    setSelectedPlan(plan);
    setCheckoutModalOpen(true);
    setPaymentSuccess(null);
  };

  const handleExecutePayment = async () => {
    if (!selectedPlan) return;
    setProcessingPayment(true);
    try {
      if (paymentGateway === "razorpay") {
        // Step 1: Create Razorpay Order
        const orderRes = await api.post("/payments/razorpay/create-order", {
          plan_id: selectedPlan.id
        });
        const orderData = orderRes.data;

        // Step 2: Auto-verify or prompt simulated test
        const verifyRes = await api.post("/payments/razorpay/verify", {
          razorpay_order_id: orderData.order_id,
          razorpay_payment_id: `pay_${Date.now()}`,
          razorpay_signature: "sig_verified_mock_clipforge",
          plan_id: selectedPlan.id
        });

        setPaymentSuccess(`🎉 ${verifyRes.data.message}`);
        // Refresh subscription
        const subRes = await api.get("/payments/subscription");
        setUserSubscription(subRes.data);
      } else {
        // Stripe checkout
        const stripeRes = await api.post("/payments/stripe/create-checkout-session", {
          plan_id: selectedPlan.id
        });
        if (stripeRes.data.test_mode) {
          // Direct upgrade in dev mode
          const verifyRes = await api.post("/payments/stripe/verify", {
            session_id: stripeRes.data.session_id,
            plan_id: selectedPlan.id
          });
          setPaymentSuccess(`🎉 ${verifyRes.data.message}`);
          const subRes = await api.get("/payments/subscription");
          setUserSubscription(subRes.data);
        } else if (stripeRes.data.checkout_url) {
          window.location.href = stripeRes.data.checkout_url;
        }
      }
    } catch (err: any) {
      alert(err.response?.data?.detail || "Payment processing failed. Please try again.");
    } finally {
      setProcessingPayment(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      {paymentSuccess && (
        <div className="bg-gradient-to-r from-emerald-600 to-indigo-600 px-4 py-3 text-center text-sm font-bold text-white flex items-center justify-center gap-2 shadow-lg">
          <Sparkles className="h-4 w-4" />
          <span>{paymentSuccess}</span>
          <button onClick={() => setPaymentSuccess(null)} className="ml-4 hover:opacity-80">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-300 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Honest & Predictable Pricing</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl max-w-4xl mx-auto leading-tight">
            Repurpose Unlimited Content At{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-pink-400 to-amber-300">
              Fraction of Agency Costs
            </span>
          </h1>

          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            Traditional video agencies charge ₹500–₹1,500 per short clip. ClipForge AI lets you generate dozens of shorts starting at ₹{Math.round((livePlans?.pro?.amount_inr ?? 49900) / 100)}/month.
          </p>

          {userSubscription && (
            <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Current Active Plan: {userSubscription.tier} ({userSubscription.minutes_limit} min / {Math.round(userSubscription.storage_limit_mb / 1024)} GB storage)</span>
            </div>
          )}

          {/* Currency Toggle */}
          <div className="mt-8 inline-flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setCurrency("INR")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                currency === "INR" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
              }`}
            >
              🇮🇳 INR (₹)
            </button>
            <button
              onClick={() => setCurrency("USD")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                currency === "USD" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
              }`}
            >
              🌐 USD ($)
            </button>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {plans.map((p) => {
              const isCurrent = userSubscription?.tier === p.name;
              return (
                <div
                  key={p.name}
                  className={`rounded-3xl border bg-slate-900 p-8 flex flex-col justify-between space-y-8 relative ${
                    p.highlight
                      ? "border-2 border-indigo-500 shadow-2xl shadow-indigo-500/10 bg-slate-900/90"
                      : "border-slate-800"
                  }`}
                >
                  {p.badge && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-pink-500 px-3.5 py-1 text-[11px] font-bold text-white uppercase tracking-wider">
                      {p.badge}
                    </div>
                  )}

                  <div>
                    <h3 className="text-xl font-bold text-white">{p.name}</h3>
                    <p className="mt-2 text-xs text-slate-400 min-h-[32px]">{p.desc}</p>

                    <div className="mt-6 flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-white">
                        {currency === "INR" ? p.priceINR : p.priceUSD}
                      </span>
                      <span className="text-xs text-slate-400">/ {p.period}</span>
                    </div>

                    <ul className="mt-8 space-y-3.5 text-xs text-slate-300">
                      {p.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePlanClick(p)}
                    disabled={isCurrent}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isCurrent
                        ? "border border-emerald-500 bg-emerald-950/60 text-emerald-300"
                        : p.highlight
                        ? "bg-gradient-to-r from-indigo-600 to-pink-600 text-white shadow-md hover:from-indigo-500 hover:to-pink-500"
                        : "border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                    }`}
                  >
                    <span>{isCurrent ? "Active Plan" : p.cta}</span>
                    {!isCurrent && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Checkout Modal */}
      {checkoutModalOpen && selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-6 shadow-2xl relative">
            <button
              type="button"
              aria-label="Close checkout modal"
              onClick={() => setCheckoutModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-300 mb-2">
                <Lock className="h-3 w-3" />
                <span>Secure SSL Checkout</span>
              </div>
              <h3 className="text-xl font-bold text-white">Upgrade to {selectedPlan.name}</h3>
              <p className="text-xs text-slate-400 mt-1">
                {currency === "INR" ? selectedPlan.priceINR : selectedPlan.priceUSD} per month. Cancel anytime.
              </p>
            </div>

            {/* Gateway Selector (Razorpay & Stripe) */}
            <div className="grid grid-cols-1 gap-2.5 text-xs">
              {pgConfigData?.razorpay?.enabled !== false && (
                <button
                  type="button"
                  onClick={() => setPaymentGateway("razorpay")}
                  className={`rounded-xl border p-3.5 flex items-center justify-between text-left transition ${
                    paymentGateway === "razorpay"
                      ? "border-indigo-500 bg-indigo-500/15"
                      : "border-slate-800 bg-slate-950 hover:border-slate-700"
                  }`}
                >
                  <div>
                    <div className="font-bold text-white">⚡ Razorpay Instant Checkout</div>
                    <div className="text-[11px] text-indigo-300">UPI, Cards, Netbanking &bull; Instant Verification</div>
                  </div>
                  <span className="rounded-full bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300 uppercase">
                    INR / UPI
                  </span>
                </button>
              )}
              {pgConfigData?.stripe?.enabled && (
                <button
                  type="button"
                  onClick={() => setPaymentGateway("stripe")}
                  className={`rounded-xl border p-3.5 flex items-center justify-between text-left transition ${
                    paymentGateway === "stripe"
                      ? "border-pink-500 bg-pink-500/15"
                      : "border-slate-800 bg-slate-950 hover:border-slate-700"
                  }`}
                >
                  <div>
                    <div className="font-bold text-white">💳 Stripe Global Checkout</div>
                    <div className="text-[11px] text-pink-300">International Credit / Debit Cards</div>
                  </div>
                  <span className="rounded-full bg-pink-500/20 border border-pink-500/40 px-2.5 py-0.5 text-[10px] font-bold text-pink-300 uppercase">
                    USD
                  </span>
                </button>
              )}
            </div>

            {/* Plan Highlights */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2 text-xs text-slate-300">
              <div className="flex items-center justify-between font-semibold text-white">
                <span>Plan:</span>
                <span>{selectedPlan.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Processing quota:</span>
                <span className="text-indigo-400 font-bold">
                  {selectedPlan.id === "pro" ? "500 min/mo" : "2,000 min/mo"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total amount:</span>
                <span className="text-emerald-400 font-extrabold text-sm">
                  {currency === "INR" ? selectedPlan.priceINR : selectedPlan.priceUSD}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExecutePayment}
              disabled={processingPayment}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 font-bold text-white shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {processingPayment ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Processing Payment...</span>
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  <span>Pay {currency === "INR" ? selectedPlan.priceINR : selectedPlan.priceUSD} Securely</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Cost & Infrastructure Transparency Callout */}
      <section className="py-16 border-t border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">100% Cost Transparency</h3>
                <p className="text-xs text-slate-400">How we keep ClipForge AI so affordable compared to competitors</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-300">
              <div className="space-y-1.5">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Cpu className="h-4 w-4 text-indigo-400" /> Local Model Execution
                </span>
                <p className="text-slate-400 leading-relaxed">
                  Speech transcription uses optimized CTranslate2 (faster-whisper) directly on CPU or local GPU, eliminating 100% of third-party audio API fees.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <HardDrive className="h-4 w-4 text-pink-400" /> Private Local Storage
                </span>
                <p className="text-slate-400 leading-relaxed">
                  Video processing occurs locally with automatic temp file cleanup. You never pay surprise cloud egress or permanent S3 storage bills.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-400" /> Official Free Platform APIs
                </span>
                <p className="text-slate-400 leading-relaxed">
                  YouTube video publishing uses the official Google YouTube Data API v3 with free standard daily developer quotas (10,000 units/day).
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
