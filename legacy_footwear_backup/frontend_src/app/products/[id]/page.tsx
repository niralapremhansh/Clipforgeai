"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "../../../components/Navbar";
import Footer from "../../../components/Footer";
import Chatbot from "../../../components/Chatbot";
import { useGlobalState } from "../../../context/StateContext";
import { Star, ShoppingCart, Heart, GitCompare, Sparkles, Send, Brain, Bot, Smile, Frown, MessageCircle, AlertCircle, Check } from "lucide-react";

interface Review {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  sentiment?: "positive" | "negative" | "neutral";
  createdAt: string;
}

interface QnA {
  id: string;
  question: string;
  askedBy: string;
  answer?: string;
  answeredBy?: string;
  createdAt: string;
}

interface Product {
  id: string;
  sellerId: string;
  storeName: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  description: string;
  price: number;
  oldPrice?: number;
  images: string[];
  colors: string[];
  sizes: number[];
  stock: number;
  rating: number;
  reviewsCount: number;
  reviews: Review[];
  qna: QnA[];
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlist, comparison, toggleComparison, token, user } = useGlobalState();
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState("");
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState("");
  
  // Interactive reviews and Q&As state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  
  // AI Pitch Generator
  const [aiPitch, setAiPitch] = useState("");
  const [generatingPitch, setGeneratingPitch] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchProduct = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/products/${id}`);
        if (res.ok) {
          const data = await res.json();
          setProduct(data);
          setActiveImage(data.images[0]);
          if (data.colors && data.colors.length > 0) setSelectedColor(data.colors[0]);
          if (data.sizes && data.sizes.length > 0) setSelectedSize(data.sizes[0]);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchProduct();
  }, [id]);

  const handleAddToCart = () => {
    if (!product) return;
    if (!selectedSize) {
      alert("Please select a shoe size first.");
      return;
    }
    addToCart({
      productId: product.id,
      name: product.name,
      image: product.images[0],
      price: product.price,
      quantity: 1,
      size: selectedSize,
      color: selectedColor || "Black",
      sellerId: product.sellerId,
      storeName: product.storeName,
    });
    alert("Product added to your cart!");
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      alert("Please log in to submit a review.");
      return;
    }
    if (!reviewComment.trim()) return;

    try {
      const res = await fetch(`http://localhost:5000/api/products/${product?.id}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      if (res.ok) {
        const data = await res.json();
        setProduct((prev) => {
          if (!prev) return null;
          const updatedReviews = [...(prev.reviews || []), data.review];
          return {
            ...prev,
            reviews: updatedReviews,
            reviewsCount: updatedReviews.length,
            rating: data.averageRating,
          };
        });
        setReviewComment("");
        alert("Review submitted and processed by AI Sentiment Engine!");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      alert("Please log in to ask a question.");
      return;
    }
    if (!newQuestion.trim()) return;

    try {
      const res = await fetch(`http://localhost:5000/api/products/${product?.id}/questions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: newQuestion }),
      });
      if (res.ok) {
        const data = await res.json();
        setProduct((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            qna: [...(prev.qna || []), data.qna],
          };
        });
        setNewQuestion("");
        alert("Your question has been posted to the community!");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateAIPitch = async () => {
    if (!product) return;
    setGeneratingPitch(true);
    setAiPitch("");
    try {
      const res = await fetch("http://localhost:5000/api/products/generate-description", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token || ""}`, // optional
        },
        body: JSON.stringify({
          name: product.name,
          brand: product.brand,
          category: product.category,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setAiPitch(data.description);
      }
    } catch (err) {
      setAiPitch("Error generating AI pitch. Try again.");
    } finally {
      setGeneratingPitch(false);
    }
  };

  if (!product) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex justify-center items-center">
          <p className="text-sm text-zinc-400">Loading product specs...</p>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 w-full space-y-12">
        
        {/* Core Product Information Card */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-xl">
          {/* Gallery Columns */}
          <div className="space-y-4">
            <div className="h-96 w-full rounded-2xl overflow-hidden bg-zinc-50 relative border border-zinc-100 dark:border-zinc-850">
              <img src={activeImage} alt={product.name} className="h-full w-full object-cover" />
            </div>
            <div className="flex space-x-2">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(img)}
                  className={`h-20 w-20 rounded-xl overflow-hidden bg-zinc-50 border-2 transition-all ${
                    activeImage === img ? "border-purple-500" : "border-transparent"
                  }`}
                >
                  <img src={img} alt="thumbnail" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Details Column */}
          <div className="space-y-6">
            <div>
              <span className="text-xs uppercase font-extrabold tracking-widest text-zinc-400">{product.brand}</span>
              <h1 className="font-outfit text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white mt-1">
                {product.name}
              </h1>
              
              <div className="mt-2 flex items-center space-x-3 text-xs">
                <div className="flex items-center text-orange-500 font-bold">
                  <Star size={14} className="mr-0.5" fill="currentColor" />
                  <span>{product.rating}</span>
                </div>
                <span className="text-zinc-400">|</span>
                <span className="text-zinc-400 font-medium">{product.reviewsCount} Ratings</span>
                <span className="text-zinc-400">|</span>
                <span className="text-emerald-500 font-bold">Store: {product.storeName}</span>
              </div>
            </div>

            {/* Price section */}
            <div className="flex items-baseline space-x-3">
              <span className="font-outfit text-3xl font-black text-zinc-950 dark:text-white">₹{product.price}</span>
              {product.oldPrice && (
                <span className="text-base text-zinc-400 line-through">₹{product.oldPrice}</span>
              )}
            </div>

            {/* Sizes selector */}
            <div>
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Select Shoe Size (UK)</h3>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setSelectedSize(sz)}
                    className={`h-10 w-12 rounded-xl text-xs font-bold transition-all border ${
                      selectedSize === sz
                        ? "border-purple-500 bg-purple-500/10 text-purple-500 scale-105 shadow-sm"
                        : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Colors selector */}
            <div>
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Select Color Variant</h3>
              <div className="flex gap-3">
                {product.colors.map((col) => (
                  <button
                    key={col}
                    onClick={() => setSelectedColor(col)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all border ${
                      selectedColor === col
                        ? "border-purple-500 bg-purple-500/10 text-purple-500"
                        : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-350 dark:hover:border-zinc-700"
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex items-center space-x-4 pt-4">
              <button
                onClick={handleAddToCart}
                className="flex-1 flex justify-center items-center space-x-2 rounded-xl bg-purple-600 py-3 text-sm font-bold text-white hover:bg-purple-700 transition-colors shadow-lg shadow-purple-500/10"
              >
                <ShoppingCart size={16} />
                <span>Add to Cart</span>
              </button>

              <button
                onClick={() => toggleWishlist(product)}
                className={`rounded-xl border p-3 transition-colors ${
                  wishlist.some((w) => w.productId === product.id)
                    ? "border-red-500 bg-red-500/5 text-red-500 animate-pulse"
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-600"
                }`}
                title="Wishlist"
              >
                <Heart size={18} fill={wishlist.some((w) => w.productId === product.id) ? "currentColor" : "none"} />
              </button>

              <button
                onClick={() => toggleComparison(product.id)}
                className={`rounded-xl border p-3 transition-colors ${
                  comparison.includes(product.id)
                    ? "border-purple-500 bg-purple-500/5 text-purple-500"
                    : "border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-600"
                }`}
                title="Compare Footwear"
              >
                <GitCompare size={18} />
              </button>
            </div>

            {/* Product description */}
            <div className="border-t border-zinc-100 dark:border-zinc-800/80 pt-4 space-y-2 text-xs">
              <h4 className="font-bold text-zinc-900 dark:text-zinc-200">Catalog Description</h4>
              <p className="leading-relaxed text-zinc-400">{product.description}</p>
            </div>

            {/* AI Pitch Generator Widget */}
            <div className="border-t border-zinc-150 dark:border-zinc-800/80 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-200 flex items-center">
                  <Sparkles size={14} className="text-purple-500 mr-1.5" /> AI Product pitch helper
                </h4>
                <button
                  onClick={handleGenerateAIPitch}
                  disabled={generatingPitch}
                  className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-[10px] font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors flex items-center"
                >
                  {generatingPitch ? "Generating..." : "Generate AI Pitch"}
                </button>
              </div>

              {aiPitch && (
                <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4 text-[11px] leading-relaxed text-zinc-300">
                  <Bot size={16} className="text-purple-500 mb-1" />
                  {aiPitch}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Q&A Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Reviews & Sentiment */}
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
            <h3 className="font-outfit text-base font-black text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-zinc-850 pb-3">
              Customer Reviews & AI Sentiment
            </h3>

            {/* Submission form */}
            <form onSubmit={handleAddReview} className="space-y-3">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-zinc-400">Rating:</span>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(parseInt(e.target.value))}
                  className="rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
                >
                  <option value="5">5 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="2">2 Stars</option>
                  <option value="1">1 Star</option>
                </select>
              </div>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="Post public review comment..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs focus:outline-none"
                />
                <button type="submit" className="rounded-xl bg-purple-600 px-4 text-xs font-bold text-white hover:bg-purple-700">
                  Post
                </button>
              </div>
            </form>

            {/* List */}
            <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
              {product.reviews && product.reviews.length > 0 ? (
                product.reviews.map((rev) => (
                  <div key={rev.id} className="border-b border-zinc-50 dark:border-zinc-850 pb-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">{rev.userName}</span>
                      <div className="flex items-center space-x-1.5">
                        <span className="flex items-center text-orange-500 font-semibold text-[10px]">
                          <Star size={10} className="mr-0.5" fill="currentColor" /> {rev.rating}
                        </span>
                        
                        {/* AI Sentiment Label */}
                        {rev.sentiment && (
                          <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                            rev.sentiment === "positive"
                              ? "bg-green-500/10 text-green-500 border border-green-500/20"
                              : rev.sentiment === "negative"
                              ? "bg-red-500/10 text-red-500 border border-red-500/20"
                              : "bg-zinc-500/10 text-zinc-400 border border-zinc-500/20"
                          }`}>
                            {rev.sentiment === "positive" && <Smile size={8} className="mr-0.5" />}
                            {rev.sentiment === "negative" && <Frown size={8} className="mr-0.5" />}
                            {rev.sentiment}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-zinc-400 leading-relaxed">{rev.comment}</p>
                  </div>
                ))
              ) : (
                <p className="text-zinc-400 text-xs text-center py-6">No reviews yet. Be the first to review!</p>
              )}
            </div>
          </div>

          {/* Product Q&A */}
          <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-md space-y-6">
            <h3 className="font-outfit text-base font-black text-zinc-900 dark:text-white border-b border-zinc-100 dark:border-zinc-850 pb-3">
              Product Q&A Forum
            </h3>

            {/* Ask form */}
            <form onSubmit={handleAddQuestion} className="flex space-x-2">
              <input
                type="text"
                placeholder="Ask vendor/community a question..."
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs focus:outline-none"
              />
              <button type="submit" className="rounded-xl bg-purple-600 px-4 text-xs font-bold text-white hover:bg-purple-700">
                Ask
              </button>
            </form>

            {/* Q&A List */}
            <div className="space-y-4 max-h-80 overflow-y-auto pr-2">
              {product.qna && product.qna.length > 0 ? (
                product.qna.map((q) => (
                  <div key={q.id} className="border-b border-zinc-50 dark:border-zinc-850 pb-3 text-xs space-y-2">
                    <div>
                      <span className="font-extrabold text-purple-500 uppercase mr-1 text-[10px]">Q:</span>
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">{q.question}</span>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Asked by: {q.askedBy}</p>
                    </div>
                    {q.answer ? (
                      <div className="bg-zinc-50 dark:bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-100 dark:border-zinc-800/40">
                        <span className="font-extrabold text-green-500 uppercase mr-1 text-[10px]">A:</span>
                        <span className="text-zinc-300">{q.answer}</span>
                        <p className="text-[9px] text-zinc-500 font-semibold mt-1">Answered by: {q.answeredBy}</p>
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-500 italic">Pending answer from verified seller...</p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-zinc-400 text-xs text-center py-6">No questions asked yet. Have any doubts?</p>
              )}
            </div>
          </div>
        </div>
      </main>

      <Chatbot />
      <Footer />
    </div>
  );
}
