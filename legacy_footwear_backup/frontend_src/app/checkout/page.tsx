"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Chatbot from "../../components/Chatbot";
import { useGlobalState } from "../../context/StateContext";
import { CreditCard, Landmark, Shield, Wallet, ArrowLeft, CheckCircle2, Loader2, Sparkles } from "lucide-react";

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, cart, clearCart, refreshWallet } = useGlobalState();

  const couponCode = searchParams.get("coupon") || "";
  const discountPercent = parseFloat(searchParams.get("discount") || "0");

  // Address State
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrZip, setAddrZip] = useState("");
  
  // Wallet Toggle
  const [useWallet, setUseWallet] = useState(false);

  // Payment Selection
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "razorpay" | "wallet" | "cod" | "emi">("stripe");
  
  // Simulated Card Payment Gateway Screen
  const [showGateSim, setShowGateSim] = useState(false);
  const [simCardNo, setSimCardNo] = useState("4111 2222 3333 4444");
  const [simExpiry, setSimExpiry] = useState("12/29");
  const [simCVV, setSimCVV] = useState("123");
  const [gateOTP, setGateOTP] = useState("");
  const [gateStep, setGateStep] = useState<"card" | "otp" | "loading" | "success">("card");
  
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [placedOrder, setPlacedOrder] = useState<any>(null);

  // Auto-fill address if user has saved ones
  useEffect(() => {
    if (user && user.addresses && user.addresses.length > 0) {
      const defAddr = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      setAddrName(defAddr.name);
      setAddrPhone(defAddr.phone);
      setAddrStreet(defAddr.street);
      setAddrCity(defAddr.city);
      setAddrState(defAddr.state);
      setAddrZip(defAddr.postalCode);
    }
  }, [user]);

  // Cost math
  const subTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = parseFloat((subTotal * 0.18).toFixed(2));
  const shippingFee = subTotal > 3000 || subTotal === 0 ? 0 : 150;
  const discountVal = parseFloat((subTotal * (discountPercent / 100)).toFixed(2));
  
  let totalPayable = subTotal + tax + shippingFee - discountVal;
  
  let walletDeducted = 0;
  if (useWallet && user) {
    if (user.walletBalance >= totalPayable) {
      walletDeducted = totalPayable;
      totalPayable = 0;
    } else {
      walletDeducted = user.walletBalance;
      totalPayable -= user.walletBalance;
    }
  }

  const handlePlaceOrderSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg("");
    setCheckoutLoading(true);

    if (!token) {
      alert("Please log in to complete checkout.");
      router.push("/products?auth=true");
      return;
    }

    if (!addrStreet || !addrCity || !addrZip) {
      setErrorMsg("Shipping address details are required.");
      setCheckoutLoading(false);
      return;
    }

    try {
      const res = await fetch("http://localhost:5000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: cart,
          shippingAddress: {
            name: addrName || user?.name || "Jane Doe",
            phone: addrPhone || "+919876543210",
            street: addrStreet,
            city: addrCity,
            state: addrState || "Haryana",
            postalCode: addrZip,
            country: "India",
          },
          paymentMethod: totalPayable === 0 ? "wallet" : paymentMethod,
          couponCode,
          useWallet,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setPlacedOrder(data.order);
        clearCart();
        refreshWallet();
      } else {
        setErrorMsg(data.message);
      }
    } catch (err) {
      setErrorMsg("Order checkout failed. Verify backend services.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const startPaymentSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === "cod" || totalPayable === 0) {
      handlePlaceOrderSubmit();
    } else {
      setShowGateSim(true);
      setGateStep("card");
    }
  };

  const handleSimSubmitCard = () => {
    setGateStep("loading");
    setTimeout(() => {
      // Dispatch mock verification OTP to developer log
      console.log(`🔑 BANK SIMULATED SMS OTP CODE: 987654`);
      setGateStep("otp");
    }, 1200);
  };

  const handleSimVerifyOTP = () => {
    if (gateOTP === "987654" || gateOTP === "123456") {
      setGateStep("loading");
      setTimeout(() => {
        setGateStep("success");
        setTimeout(() => {
          setShowGateSim(false);
          handlePlaceOrderSubmit();
        }, 1000);
      }, 1200);
    } else {
      alert("Invalid SMS OTP code. Enter 987654.");
    }
  };

  if (placedOrder) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-between">
        <Navbar />
        <main className="flex-1 mx-auto max-w-md px-4 py-16 text-center space-y-6">
          <div className="flex justify-center text-green-500">
            <CheckCircle2 size={64} className="animate-bounce" />
          </div>
          <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white">Order Confirmed!</h2>
          <p className="text-xs text-zinc-400">
            Your payment was verified and order <b>{placedOrder.id}</b> has been queued for shipping. Invoice generated.
          </p>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 text-left text-xs space-y-2">
            <div><b>Order ID:</b> {placedOrder.id}</div>
            <div><b>Payment Method:</b> {placedOrder.paymentMethod.toUpperCase()}</div>
            <div><b>Amount Paid:</b> ₹{placedOrder.grandTotal}</div>
            <div><b>Recipient:</b> {placedOrder.shippingAddress.name}</div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => router.push("/products?orders=true")}
              className="flex-1 rounded-xl bg-purple-600 py-3 text-xs font-bold text-white hover:bg-purple-700"
            >
              Track Shipments
            </button>
            <button
              onClick={() => router.push("/")}
              className="flex-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 py-3 text-xs font-bold hover:bg-zinc-200"
            >
              Return Home
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="flex items-center space-x-2 text-zinc-400 hover:text-zinc-200 mb-6 cursor-pointer" onClick={() => router.push("/cart")}>
          <ArrowLeft size={16} />
          <span className="text-xs font-semibold">Back to Cart</span>
        </div>

        <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white mb-8">One-Page Secure Checkout</h2>

        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-xs font-semibold text-red-500">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Checkout Checkout Forms */}
          <div className="lg:col-span-2 space-y-6">
            <form onSubmit={startPaymentSimulation} className="space-y-6">
              
              {/* Shipping Details */}
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-4">
                <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">1. Shipping Location</h3>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Receiver Name</label>
                    <input
                      type="text"
                      required
                      value={addrName}
                      onChange={(e) => setAddrName(e.target.value)}
                      placeholder="Jane Doe"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Contact Phone</label>
                    <input
                      type="text"
                      required
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Street Address</label>
                    <input
                      type="text"
                      required
                      value={addrStreet}
                      onChange={(e) => setAddrStreet(e.target.value)}
                      placeholder="Flat, Apartment No, Street Name"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">City</label>
                    <input
                      type="text"
                      required
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="Gurugram"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">PIN Postal Code</label>
                    <input
                      type="text"
                      required
                      value={addrZip}
                      onChange={(e) => setAddrZip(e.target.value)}
                      placeholder="122002"
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Wallet Deduction Picker */}
              {user && user.walletBalance > 0 && (
                <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md flex items-center justify-between">
                  <div className="flex items-center space-x-3 text-xs">
                    <Wallet className="text-purple-500" size={20} />
                    <div>
                      <p className="font-bold text-zinc-800 dark:text-zinc-200">Apply Marketplace Wallet Balance</p>
                      <p className="text-[10px] text-zinc-400">Available Balance: ₹{user.walletBalance}</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={() => setUseWallet(!useWallet)}
                    className="h-4 w-4 rounded border-zinc-300 text-purple-600 focus:ring-purple-500 accent-purple-600"
                  />
                </div>
              )}

              {/* Payment Methods */}
              {totalPayable > 0 && (
                <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-4">
                  <h3 className="font-outfit text-sm font-bold uppercase tracking-wider text-zinc-400">2. Payment Gateway Method</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: "stripe", name: "Stripe Card", icon: <CreditCard size={18} /> },
                      { id: "razorpay", name: "Razorpay Checkout", icon: <Landmark size={18} /> },
                      { id: "cod", name: "Cash on Delivery", icon: <Shield size={18} /> }
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id as any)}
                        className={`flex items-center space-x-3 rounded-xl border p-4 text-xs font-semibold transition-all ${
                          paymentMethod === method.id
                            ? "border-purple-500 bg-purple-500/5 text-purple-500 scale-102"
                            : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-950"
                        }`}
                      >
                        {method.icon}
                        <span>{method.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={checkoutLoading}
                className="w-full flex justify-center items-center space-x-2 rounded-xl bg-purple-600 py-3 text-xs font-bold text-white hover:bg-purple-700 transition-colors shadow-lg"
              >
                {checkoutLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <span>Place Order & Authorize (₹{totalPayable})</span>
                )}
              </button>
            </form>
          </div>

          {/* Checkout Right Column Summary */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
              <h3 className="font-outfit text-base font-black text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-zinc-850 pb-3">Order Checkout</h3>
              
              <div className="space-y-4 max-h-56 overflow-y-auto pr-2">
                {cart.map((item, idx) => (
                  <div key={idx} className="flex items-center space-x-3 border-b border-zinc-50 dark:border-zinc-850 pb-3 last:border-0 last:pb-0">
                    <img src={item.image} alt={item.name} className="h-10 w-10 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[11px] font-bold truncate text-zinc-800 dark:text-zinc-200">{item.name}</h4>
                      <p className="text-[9px] text-zinc-400">Qty: {item.quantity} | Size: {item.size}</p>
                    </div>
                    <span className="text-xs font-black text-zinc-800 dark:text-zinc-200">₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>

              {/* Price Details breakdown */}
              <div className="border-t border-zinc-100 dark:border-zinc-800/80 pt-4 space-y-3 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Items Subtotal</span>
                  <span>₹{subTotal}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>GST Tax (18%)</span>
                  <span>₹{tax}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Delivery Charges</span>
                  <span>{shippingFee > 0 ? `₹${shippingFee}` : "Free"}</span>
                </div>
                {discountVal > 0 && (
                  <div className="flex justify-between text-green-500 font-medium">
                    <span>Discount Coupon ({discountPercent}%)</span>
                    <span>-₹{discountVal}</span>
                  </div>
                )}
                {walletDeducted > 0 && (
                  <div className="flex justify-between text-purple-500 font-medium">
                    <span>Deducted from Wallet</span>
                    <span>-₹{walletDeducted}</span>
                  </div>
                )}
                
                <div className="border-t border-zinc-100 dark:border-zinc-800/80 pt-3 flex justify-between text-sm font-black text-zinc-900 dark:text-white">
                  <span>Amount Payable</span>
                  <span>₹{totalPayable}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Simulated 3DS Card Payment Gateway Dialog Modal */}
      {showGateSim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl border border-zinc-200 dark:border-zinc-850 bg-white dark:bg-zinc-900 p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3">
              <h3 className="font-outfit text-sm font-bold text-zinc-900 dark:text-white flex items-center">
                <Sparkles size={16} className="text-purple-500 mr-1.5" /> 3D Secure Payment Simulator
              </h3>
              <button onClick={() => setShowGateSim(false)} className="text-zinc-400 hover:text-zinc-200">
                Cancel
              </button>
            </div>

            {gateStep === "card" && (
              <div className="space-y-4 text-xs">
                <p className="text-[10px] text-zinc-400">Simulating card authentication via Stripe Checkout session.</p>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase">Card Number</label>
                  <input
                    type="text"
                    value={simCardNo}
                    onChange={(e) => setSimCardNo(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-center text-sm font-semibold tracking-wider focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">Expiration</label>
                    <input
                      type="text"
                      value={simExpiry}
                      onChange={(e) => setSimExpiry(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-center focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-zinc-400 uppercase">CVV</label>
                    <input
                      type="password"
                      value={simCVV}
                      onChange={(e) => setSimCVV(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-center focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  onClick={handleSimSubmitCard}
                  className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 transition-colors"
                >
                  Pay ₹{totalPayable}
                </button>
              </div>
            )}

            {gateStep === "otp" && (
              <div className="space-y-4 text-xs">
                <p className="text-[10px] text-zinc-400">A simulated verification code has been dispatched. Check developer log or enter <b>987654</b>.</p>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest text-center">Enter Bank OTP Code</label>
                  <input
                    type="text"
                    required
                    value={gateOTP}
                    onChange={(e) => setGateOTP(e.target.value)}
                    placeholder="Enter code"
                    className="mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-center text-lg font-bold tracking-widest focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleSimVerifyOTP}
                  className="w-full rounded-xl bg-purple-600 py-3 font-bold text-white hover:bg-purple-700 transition-colors"
                >
                  Submit & Verify
                </button>
              </div>
            )}

            {gateStep === "loading" && (
              <div className="flex flex-col items-center justify-center py-8 space-y-3">
                <Loader2 size={32} className="animate-spin text-purple-500" />
                <span className="text-xs text-zinc-400">Processing secure transaction...</span>
              </div>
            )}

            {gateStep === "success" && (
              <div className="flex flex-col items-center justify-center py-8 space-y-3">
                <div className="text-green-500 animate-pulse"><CheckCircle2 size={32} /></div>
                <span className="text-xs text-green-500 font-bold">Transaction Authorized Successfully!</span>
              </div>
            )}
          </div>
        </div>
      )}

      <Chatbot />
      <Footer />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}>
      <CheckoutContent />
    </Suspense>
  );
}
