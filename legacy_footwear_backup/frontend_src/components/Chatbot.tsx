"use client";

import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Bot, User } from "lucide-react";
import { useGlobalState } from "../context/StateContext";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: Date;
}

export default function Chatbot() {
  const { user } = useGlobalState();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init",
      sender: "bot",
      text: "Hello! I am StepLux's AI Shopping Assistant. How can I help you today? Ask me about order tracking, return policies, or payment options!",
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg: ChatMessage = {
      id: "u_" + Math.random().toString(),
      sender: "user",
      text: inputText,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");

    // Simulate AI response delay
    setTimeout(() => {
      let replyText = "I'm sorry, I didn't quite catch that. Could you please specify if you're asking about 'returns', 'shipping', 'payments', or a 'refund'?";
      const query = inputText.toLowerCase();

      if (query.includes("return") || query.includes("replacement") || query.includes("replace")) {
        replyText = "StepLux offers a hassle-free 7-day Return and Replacement policy. You can initiate this from your Profile > My Orders section by clicking 'Request Return'. The reverse logistics pickup is free of charge.";
      } else if (query.includes("ship") || query.includes("delivery") || query.includes("track") || query.includes("order")) {
        if (user) {
          replyText = `Hi ${user.name}, you can view your active order timeline under 'My Orders'. Typical delivery takes 3-5 business days depending on your PIN code.`;
        } else {
          replyText = "Standard delivery takes 3-5 business days. Please login to track your orders in real-time.";
        }
      } else if (query.includes("payment") || query.includes("stripe") || query.includes("razorpay") || query.includes("upi") || query.includes("cod")) {
        replyText = "We accept credit/debit cards (via Stripe), UPI, Net Banking, EMI, and Cash on Delivery (COD). All payment gateways are highly encrypted and secure.";
      } else if (query.includes("refund")) {
        replyText = "Once the return pickup is verified by our delivery partner, refunds are processed instantly and credited directly to your StepLux Marketplace Wallet. You can use these funds for your next purchase or withdraw them.";
      } else if (query.includes("wallet") || query.includes("reward") || query.includes("point")) {
        replyText = "You earn 5% cashback in reward points on every order. 1 Reward Point = 1 INR. You can also pay directly using your Wallet balance at checkout!";
      } else if (query.includes("coupon") || query.includes("discount")) {
        replyText = "Use coupon code 'WELCOME10' to get 10% off on your checkout. Sellers may also offer custom store coupons shown on the cart page.";
      } else if (query.includes("hello") || query.includes("hi") || query.includes("hey")) {
        replyText = "Hello! Hope you are having a wonderful shopping day. What footwear style are you looking for today?";
      }

      const botMsg: ChatMessage = {
        id: "b_" + Math.random().toString(),
        sender: "bot",
        text: replyText,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, botMsg]);
    }, 800);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <div className="flex h-[450px] w-80 sm:w-96 flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden transition-all duration-300 ease-in-out">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-3 text-white">
            <div className="flex items-center space-x-2">
              <Bot size={20} className="text-white" />
              <div>
                <h4 className="font-outfit text-sm font-bold">StepLux Assist AI</h4>
                <span className="text-[10px] text-purple-100">Online | Agent</span>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-purple-100 hover:text-white">
              <X size={18} />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-zinc-50/50 dark:bg-zinc-950/20" ref={scrollRef}>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start space-x-2 ${
                  msg.sender === "user" ? "flex-row-reverse space-x-reverse" : ""
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    msg.sender === "user"
                      ? "bg-purple-500 text-white"
                      : "bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {msg.sender === "user" ? <User size={12} /> : <Bot size={12} />}
                </div>

                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-purple-600 text-white"
                      : "bg-white dark:bg-zinc-850 border border-zinc-250 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Input Footer Form */}
          <form onSubmit={handleSendMessage} className="border-t border-zinc-100 dark:border-zinc-800/80 p-3 bg-white dark:bg-zinc-900 flex space-x-2">
            <input
              type="text"
              placeholder="Ask me something..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs focus:border-purple-500 focus:outline-none dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-purple-600 px-3 py-2 text-white hover:bg-purple-700 transition-all"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-xl hover:scale-105 transition-all pulse-glow"
          title="Ask AI Support"
        >
          <MessageSquare size={22} />
        </button>
      )}
    </div>
  );
}
