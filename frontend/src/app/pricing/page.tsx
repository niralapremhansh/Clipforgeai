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

  const formatPlanPriceINR = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
  const formatPlanPriceUSD = (cents: number) => {
    const u = cents / 100;
    return `$${u % 1 === 0 ? u.toFixed(0) : u.toFixed(2)}`;
  };
  const buildPlanCard = (
    id: string,
    defaults: {
      name: string;
      amount_inr: number;
      amount_usd: number;
      daily_minutes_limit: number;
      minutes: number;
      max_duration_minutes: number;
      max_export_quality: string;
      watermark_enabled: boolean;
      concurrency_limit: number;
      retention_days: number;
    },
    desc: string,
    cta: string,
    badge: string | null = null,
    highlight: boolean = false
  ) => {
    const lp = livePlans?.[id] || {};
    const daily = lp.daily_minutes_limit ?? defaults.daily_minutes_limit;
    const monthly = lp.minutes ?? defaults.minutes;
    const maxDur = lp.max_duration_minutes ?? defaults.max_duration_minutes;
    const quality = lp.max_export_quality ?? defaults.max_export_quality;
    const watermark = lp.watermark_enabled ?? defaults.watermark_enabled;
    const concurrency = lp.concurrency_limit ?? defaults.concurrency_limit;
    const retention = lp.retention_days ?? defaults.retention_days;
    const inr = lp.amount_inr ?? defaults.amount_inr;
    const usd = lp.amount_usd ?? defaults.amount_usd;
    const durLabel = maxDur >= 60 ? `${Math.round(maxDur / 60)} hours` : `${maxDur} min`;

    return {
      id,
      name: lp.name || defaults.name,
      priceINR: formatPlanPriceINR(inr),
      priceUSD: formatPlanPriceUSD(usd),
      period: id === "free" ? "forever" : "per month",
      desc,
      badge,
      highlight,
      cta,
      features: [
        `${daily} min/day & ${monthly.toLocaleString("en-IN")} min/mo source processing`,
        `Max ${durLabel} source video duration`,
        `${quality} export resolution`,
        watermark ? "ClipForge watermark included" : "No watermark on exports",
        `${concurrency} concurrent processing job${concurrency > 1 ? "s" : ""}`,
        `${retention}-day cloud file retention`,
      ],
    };
  };

  const plans = [
    buildPlanCard(
      "free",
      { name: "Free", amount_inr: 0, amount_usd: 0, daily_minutes_limit: 5, minutes: 150, max_duration_minutes: 30, max_export_quality: "720p", watermark_enabled: true, concurrency_limit: 1, retention_days: 1 },
      "Try AI clipping & subtitles at zero cost.",
      "Get Started Free"
    ),
    buildPlanCard(
      "starter",
      { name: "Starter", amount_inr: 24900, amount_usd: 300, daily_minutes_limit: 60, minutes: 1800, max_duration_minutes: 120, max_export_quality: "1080p", watermark_enabled: false, concurrency_limit: 1, retention_days: 3 },
      "For new creators publishing daily Shorts & Reels.",
      "Upgrade to Starter"
    ),
    buildPlanCard(
      "creator",
      { name: "Creator", amount_inr: 49900, amount_usd: 600, daily_minutes_limit: 120, minutes: 3600, max_duration_minutes: 240, max_export_quality: "1080p", watermark_enabled: false, concurrency_limit: 2, retention_days: 7 },
      "For active YouTubers & podcasters scaling reach.",
      "Upgrade to Creator",
      "Most Popular",
      true
    ),
    buildPlanCard(
      "pro",
      { name: "Pro", amount_inr: 99900, amount_usd: 1200, daily_minutes_limit: 240, minutes: 7200, max_duration_minutes: 240, max_export_quality: "1080p", watermark_enabled: false, concurrency_limit: 3, retention_days: 15 },
      "For high-volume channels and multi-hour podcasts.",
      "Upgrade to Pro"
    ),
    buildPlanCard(
      "business",
      { name: "Business", amount_inr: 199900, amount_usd: 2400, daily_minutes_limit: 480, minutes: 14400, max_duration_minutes: 240, max_export_quality: "1080p", watermark_enabled: false, concurrency_limit: 5, retention_days: 30 },
      "For agencies & studios managing high daily volume.",
      "Upgrade to Business",
      "Best Value"
    ),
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
        const orderRes = await api.post("/payments/razorpay/create-order", {
          plan_id: selectedPlan.id
        });
        const orderData = orderRes.data;
        if (orderData.test_mode) {
          alert("Razorpay live checkout is not configured on this server yet. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Railway.");
          return;
        }
        if (!(window as any).Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Failed to load Razorpay Checkout SDK"));
            document.body.appendChild(script);
          });
        }
        const rzp = new (window as any).Razorpay({
          key: orderData.key_id,
          amount: orderData.amount,
          currency: orderData.currency || "INR",
          name: "ClipForge AI",
          description: `${selectedPlan.name} Monthly Plan`,
          order_id: orderData.order_id,
          handler: async (response: any) => {
            const verifyRes = await api.post("/payments/razorpay/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              plan_id: selectedPlan.id,
            });
            setPaymentSuccess(`🎉 ${verifyRes.data.message}`);
            const subRes = await api.get("/payments/subscription");
            setUserSubscription(subRes.data);
          },
        });
        rzp.open();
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            {plans.map((p) => {
              const tierOrder: Record<string, number> = { free: 0, starter: 1, creator: 2, pro: 3, business: 4 };
              const activeId = (userSubscription?.plan_id || "free").toLowerCase();
              const isPaidActive = activeId !== "free" && userSubscription?.subscription_status === "active";
              const isCurrent = activeId === p.id || userSubscription?.tier === p.name;
              const isIncludedLower = isPaidActive && (tierOrder[p.id] ?? 0) < (tierOrder[activeId] ?? 0);
              const isDisabled = isCurrent || isIncludedLower;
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
                    disabled={isDisabled}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 px-4 text-sm font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isCurrent
                        ? "border border-emerald-500 bg-emerald-950/60 text-emerald-300"
                        : isIncludedLower
                        ? "border border-slate-700 bg-slate-900 text-slate-400"
                        : p.highlight
                        ? "bg-gradient-to-r from-indigo-600 to-pink-600 text-white shadow-md hover:from-indigo-500 hover:to-pink-500"
                        : "border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
                    }`}
                  >
                    <span>{isCurrent ? "Active Plan" : isIncludedLower ? "Included in Your Plan" : p.cta}</span>
                    {!isDisabled && <ArrowRight className="h-4 w-4" />}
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
