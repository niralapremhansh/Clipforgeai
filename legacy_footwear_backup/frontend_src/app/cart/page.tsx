"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Chatbot from "../../components/Chatbot";
import { useGlobalState, CartItem } from "../../context/StateContext";
import { Trash2, ShieldCheck, Heart, RefreshCw, ShoppingCart, Tag, ArrowRight } from "lucide-react";

export default function CartPage() {
  const router = useRouter();
  const { cart, removeFromCart, updateCartQuantity, addToCart } = useGlobalState();
  const [saveLater, setSaveLater] = useState<CartItem[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError("");
    setCouponSuccess("");
    if (!couponCode.trim()) return;

    try {
      const res = await fetch(`http://localhost:5000/api/orders/coupons/apply?code=${couponCode}`);
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountPercent(data.discountPercent);
        setCouponSuccess(`Coupon '${data.code}' applied! You get ${data.discountPercent}% off.`);
      } else {
        setCouponError(data.message || "Invalid coupon.");
      }
    } catch (err) {
      setCouponError("Failed to apply coupon.");
    }
  };

  const handleSaveForLater = (item: CartItem) => {
    removeFromCart(item.productId, item.size, item.color);
    setSaveLater((prev) => [...prev, item]);
  };

  const handleMoveToCart = (item: CartItem) => {
    setSaveLater((prev) => prev.filter((i) => !(i.productId === item.productId && i.size === item.size && i.color === item.color)));
    addToCart(item);
  };

  const handleRemoveSaveLater = (item: CartItem) => {
    setSaveLater((prev) => prev.filter((i) => !(i.productId === item.productId && i.size === item.size && i.color === item.color)));
  };

  // Cost calculations
  const itemsSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const gstTax = parseFloat((itemsSubtotal * 0.18).toFixed(2));
  const shippingFee = itemsSubtotal > 3000 || itemsSubtotal === 0 ? 0 : 150;
  const couponDiscount = parseFloat((itemsSubtotal * (discountPercent / 100)).toFixed(2));
  const grandTotal = itemsSubtotal + gstTax + shippingFee - couponDiscount;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full">
        <h2 className="font-outfit text-2xl font-black text-zinc-900 dark:text-white mb-8">
          Shopping Cart
        </h2>

        {cart.length === 0 ? (
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-12 text-center space-y-4 shadow-md">
            <div className="flex justify-center text-zinc-400">
              <ShoppingCart size={48} />
            </div>
            <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-300">Your Cart is Empty</h3>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto">Explore premium brand collections and add items to begin checkout.</p>
            <Link
              href="/products"
              className="inline-block rounded-xl bg-purple-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-purple-700 transition-colors"
            >
              Shop Catalog
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cart Items List */}
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
                {cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-50 dark:border-zinc-850 pb-6 last:border-0 last:pb-0 gap-4"
                  >
                    <div className="flex items-center space-x-4">
                      <img src={item.image} alt={item.name} className="h-16 w-16 rounded-xl object-cover bg-zinc-50" />
                      <div>
                        <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{item.name}</h4>
                        <p className="text-[10px] text-zinc-400 mt-0.5">Size: {item.size} | Color: {item.color}</p>
                        <p className="text-[10px] text-emerald-500 font-medium mt-0.5">Seller: {item.storeName}</p>
                        
                        <div className="mt-2 flex space-x-2 text-[10px]">
                          <button
                            onClick={() => handleSaveForLater(item)}
                            className="font-bold text-purple-500 hover:underline flex items-center"
                          >
                            <Heart size={10} className="mr-0.5" /> Save For Later
                          </button>
                          <span className="text-zinc-300 dark:text-zinc-800">|</span>
                          <button
                            onClick={() => removeFromCart(item.productId, item.size, item.color)}
                            className="font-bold text-red-500 hover:underline flex items-center"
                          >
                            <Trash2 size={10} className="mr-0.5" /> Remove
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6">
                      {/* Quantity Selector */}
                      <div className="flex items-center border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-zinc-50 dark:bg-zinc-950">
                        <button
                          onClick={() => item.quantity > 1 && updateCartQuantity(item.productId, item.size, item.color, item.quantity - 1)}
                          className="px-3 py-1 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-xs font-bold">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQuantity(item.productId, item.size, item.color, item.quantity + 1)}
                          className="px-3 py-1 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-sm font-black text-zinc-900 dark:text-white">₹{item.price * item.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Save For Later List */}
              {saveLater.length > 0 && (
                <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md">
                  <h3 className="font-outfit text-sm font-bold text-zinc-900 dark:text-white mb-4">Saved For Later ({saveLater.length})</h3>
                  <div className="space-y-4">
                    {saveLater.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between border-b border-zinc-50 dark:border-zinc-800/50 pb-3 last:border-0 last:pb-0">
                        <div className="flex items-center space-x-3">
                          <img src={item.image} alt={item.name} className="h-12 w-12 rounded-lg object-cover" />
                          <div>
                            <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{item.name}</h4>
                            <p className="text-[10px] text-zinc-400">Size: {item.size} | Color: {item.color}</p>
                          </div>
                        </div>
                        <div className="flex space-x-3 items-center">
                          <button
                            onClick={() => handleMoveToCart(item)}
                            className="text-xs font-bold text-purple-500 hover:underline flex items-center"
                          >
                            Move To Cart
                          </button>
                          <button
                            onClick={() => handleRemoveSaveLater(item)}
                            className="text-xs font-bold text-red-500 hover:underline"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Cost Breakdown & Summary */}
            <div className="lg:col-span-1 space-y-6">
              <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
                <h3 className="font-outfit text-base font-black text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-zinc-850 pb-3">
                  Price Details
                </h3>

                {/* Coupon Apply Box */}
                <form onSubmit={handleApplyCoupon} className="space-y-2">
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Promo Coupon Code</label>
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      placeholder="e.g. WELCOME10"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs focus:outline-none focus:border-purple-500 dark:text-white font-mono uppercase"
                    />
                    <button type="submit" className="rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-2 text-xs font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700">
                      Apply
                    </button>
                  </div>
                  {couponError && <p className="text-[10px] text-red-500 font-semibold">{couponError}</p>}
                  {couponSuccess && <p className="text-[10px] text-green-500 font-semibold">{couponSuccess}</p>}
                </form>

                {/* Cost Math */}
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">₹{itemsSubtotal}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>CGST + SGST (18% Tax)</span>
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">₹{gstTax}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>Delivery Charges</span>
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">
                      {shippingFee > 0 ? `₹${shippingFee}` : <span className="text-green-500 font-bold uppercase">Free</span>}
                    </span>
                  </div>
                  {discountPercent > 0 && (
                    <div className="flex justify-between text-green-500 font-medium">
                      <span>Promo Coupon Discount ({discountPercent}%)</span>
                      <span>-₹{couponDiscount}</span>
                    </div>
                  )}
                  
                  <div className="border-t border-zinc-100 dark:border-zinc-800/80 pt-3 flex justify-between text-sm font-black text-zinc-900 dark:text-white">
                    <span>Order Grand Total</span>
                    <span>₹{grandTotal}</span>
                  </div>
                </div>

                {/* Safe Checkout Prompt */}
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 text-[10px] text-zinc-400 leading-relaxed flex items-start space-x-2 border border-zinc-100 dark:border-zinc-800/40">
                  <ShieldCheck className="text-emerald-500 flex-shrink-0" size={16} />
                  <span>Your payments are encrypted and secured. Choose Stripe, Razorpay, or COD on the next screen.</span>
                </div>

                {/* Checkout Trigger */}
                <button
                  onClick={() => router.push(`/checkout?discount=${discountPercent}&coupon=${couponCode}`)}
                  className="w-full flex justify-center items-center space-x-2 rounded-xl bg-purple-600 py-3 text-xs font-bold text-white hover:bg-purple-700 transition-colors shadow-lg shadow-purple-500/10"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Chatbot />
      <Footer />
    </div>
  );
}
