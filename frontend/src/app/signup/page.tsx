"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "../../context/AuthContext";
import {
  Sparkles,
  ArrowRight,
  Lock,
  Mail,
  User,
  AlertCircle,
  Globe,
  KeyRound,
  CheckCircle2,
  Send,
  X
} from "lucide-react";

export default function SignupPage() {
  const { register, sendOtp, verifyOtp, googleLogin } = useAuth();

  // User form details
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [languagePref, setLanguagePref] = useState("en");

  // OTP Verification States
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const sendingOtpRef = useRef(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [countdown, setCountdown] = useState(0);

  // Overall form status
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Google Sign-In Dialog state
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

  const GOOGLE_CLIENT_ID = "684434796994-5idtcjchdghitof08g28jn65a80l8dud.apps.googleusercontent.com";

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!(window as any).google?.accounts?.id) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
  }, []);

  const handleGoogleBtnClick = async () => {
    setError("");
    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: "email profile openid",
          callback: async (tokenResp: any) => {
            if (tokenResp?.access_token) {
              setGoogleLoading(true);
              setError("");
              try {
                await googleLogin({ access_token: tokenResp.access_token });
              } catch (err: any) {
                setError(err.response?.data?.detail || "Google authentication failed. Please try again.");
              } finally {
                setGoogleLoading(false);
              }
            }
          },
          error_callback: () => {
            setGoogleEmail("");
            setShowGoogleModal(true);
          },
        });
        client.requestAccessToken({ prompt: "select_account" });
        return;
      } catch (e) {
        console.warn("Google OAuth popup trigger notice:", e);
      }
    }
    setGoogleEmail("");
    setShowGoogleModal(true);
  };

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendOtp = async () => {
    if (sendingOtpRef.current || sendingOtp || countdown > 0) return;
    if (!email || !email.includes("@")) {
      setError("Please enter a valid Gmail / Email address first.");
      return;
    }
    sendingOtpRef.current = true;
    setError("");
    setSendingOtp(true);
    setOtpMessage("");
    try {
      const res = await sendOtp(email.trim().toLowerCase(), fullName.trim() || "Creator");
      setOtpSent(true);
      setOtpMessage(res.message || `Verification code sent to your Gmail (${email.trim().toLowerCase()}). Please check your inbox or spam folder.`);
      setCountdown(60);
    } catch (err: any) {
      const detail = err.response?.data?.detail || err.message || "Failed to dispatch OTP. Please check your email address.";
      setError(detail);
    } finally {
      sendingOtpRef.current = false;
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length < 4) {
      setError("Please enter the 6-digit verification code sent to your Gmail.");
      return;
    }
    setError("");
    setVerifyingOtp(true);
    try {
      const res = await verifyOtp(email.trim().toLowerCase(), otpCode.trim());
      setIsVerified(true);
      setOtpMessage(res.message || "Email address verified successfully!");
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || "Invalid or expired OTP code. Please try again.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isVerified) {
      setError("Please verify your Gmail address using the 6-digit OTP code before proceeding.");
      return;
    }

    setLoading(true);
    try {
      await register(
        email.trim().toLowerCase(),
        password,
        fullName.trim(),
        "creator",
        undefined,
        otpCode.trim() || undefined,
        languagePref
      );
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || "Registration failed. Please check your details and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail || !googleEmail.includes("@")) {
      setError("Please provide a valid Google/Gmail address.");
      return;
    }
    setError("");
    setGoogleLoading(true);
    try {
      await googleLogin(googleEmail.trim().toLowerCase(), googleName.trim() || undefined);
      setShowGoogleModal(false);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || "Google authentication failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleQuickGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      await googleLogin("creator@gmail.com", "Google Creator");
      setShowGoogleModal(false);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || "Google sign-up failed.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-slate-100">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-flex items-center gap-2 group mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-pink-500 text-white shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-white">
            ClipForge <span className="text-indigo-400">AI</span>
          </span>
        </Link>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          Create your verified creator account
        </h2>
        <p className="mt-2 text-xs text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-400 hover:text-indigo-300 underline">
            Sign in here
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 py-8 px-6 shadow-2xl backdrop-blur-md sm:px-10">

          {/* Error Banner */}
          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Continue with Google */}
          <div className="mb-6">
            <button
              type="button"
              onClick={handleGoogleBtnClick}
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-slate-950 border border-slate-700/80 py-2.5 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-800/80 hover:border-slate-600 transition shadow-sm disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-800" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-slate-900 px-3 text-slate-500">
                  Or register with Gmail OTP
                </span>
              </div>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aryan Sharma"
                  className="block w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            {/* Email Address + Send OTP Button */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Gmail / Email address
                </label>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    disabled={isVerified}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@gmail.com"
                    className="block w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {!isVerified && (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={sendingOtp || countdown > 0 || !email}
                    className="shrink-0 px-3.5 py-2.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-xs font-semibold text-indigo-300 hover:bg-indigo-600 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                  >
                    {sendingOtp ? (
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>{countdown > 0 ? `${countdown}s` : otpSent ? "Resend OTP" : "Send OTP"}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* OTP Notification / Status */}
            {otpMessage && (
              <div className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                isVerified
                  ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                  : "bg-indigo-500/10 border border-indigo-500/30 text-indigo-300"
              }`}>
                {isVerified ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Send className="h-4 w-4 shrink-0 text-indigo-400" />
                )}
                <span>{otpMessage}</span>
              </div>
            )}


            {/* 6-Digit OTP Input & Verification Row */}
            {otpSent && !isVerified && (
              <div className="p-3 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2">
                <label className="block text-xs font-semibold text-indigo-200">
                  Enter 6-Digit Verification Code
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="block w-full rounded-lg border border-slate-700 bg-slate-900 pl-10 pr-3 py-2 text-sm text-center font-mono tracking-widest text-amber-300 placeholder-slate-600 focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={verifyingOtp || otpCode.length < 4}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition disabled:opacity-50 shrink-0"
                  >
                    {verifyingOtp ? (
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      "Verify OTP"
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Verification code sent to <strong className="text-white">{email}</strong>. Check your Gmail inbox or spam folder (Sender: ClipForge AI Verification).
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="block w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Primary Content Language
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Globe className="h-4 w-4" />
                </div>
                <select
                  value={languagePref}
                  onChange={(e) => setLanguagePref(e.target.value)}
                  className="block w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिंदी)</option>
                  <option value="hinglish">Hinglish (Hindi in Latin script)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isVerified}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white shadow-md bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 shadow-indigo-600/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <span>
                    {!isVerified ? "Verify Email via OTP to Continue" : "Create Free Studio Account"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-4 text-[11px] text-center text-slate-400">
            By signing up, you agree to ClipForge AI&apos;s{" "}
            <Link href="/terms" className="text-indigo-400 hover:underline">Terms</Link> and{" "}
            <Link href="/privacy" className="text-indigo-400 hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </div>

      {/* Google Sign-In Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <h3 className="text-sm font-semibold text-white">Continue with Google</h3>
              </div>
              <button
                onClick={() => setShowGoogleModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGoogleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Google Account Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="yourname@gmail.com"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Display Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Your Name"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={googleLoading}
                  className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {googleLoading ? (
                    <div className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />
                  ) : (
                    "Sign Up with Google"
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleQuickGoogleSignIn}
                  disabled={googleLoading}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800/80 py-2 text-[11px] font-medium text-slate-300 hover:bg-slate-700 transition"
                >
                  ⚡ One-Click Google Demo Sign-Up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
