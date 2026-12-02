"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "../lib/api";
import { ADMIN_PANEL_PATH } from "../lib/adminRoute";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  language_pref: string;
  storage_limit_mb: number;
  minutes_limit: number;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  googleLogin: (
    emailOrCredential: string | { email?: string; name?: string; credential?: string; access_token?: string },
    name?: string
  ) => Promise<void>;
  sendOtp: (email: string, userName?: string) => Promise<any>;
  verifyOtp: (email: string, otpCode: string) => Promise<any>;
  register: (
    email: string,
    password: string,
    fullName: string,
    role?: string,
    adminKey?: string,
    verificationCode?: string,
    languagePref?: string
  ) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check localStorage on mount and validate with backend
    const savedToken = localStorage.getItem("clipforge_token");
    const savedUser = localStorage.getItem("clipforge_user");
    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setToken(savedToken);
        setUser(parsedUser);
        document.cookie = `clipforge_token=${savedToken}; path=/; SameSite=Lax`;

        // Verify token with backend
        api.get("/auth/me", { headers: { Authorization: `Bearer ${savedToken}` } })
          .then((res) => {
            if (res.data?.user) {
              setUser(res.data.user);
              localStorage.setItem("clipforge_user", JSON.stringify(res.data.user));
            }
          })
          .catch((err) => {
            if (err.response?.status === 401) {
              setToken(null);
              setUser(null);
              localStorage.removeItem("clipforge_token");
              localStorage.removeItem("clipforge_user");
            }
          })
          .finally(() => {
            setIsLoading(false);
          });
        return;
      } catch (e) {
        localStorage.removeItem("clipforge_token");
        localStorage.removeItem("clipforge_user");
      }
    }
    setIsLoading(false);
  }, []);

  // Resilient postAuth helper that uses api.post and falls back to native fetch on any network anomaly
  const postAuth = async (endpoint: string, body: any): Promise<any> => {
    try {
      const res = await api.post(endpoint, body);
      return res.data;
    } catch (err: any) {
      if (!err.response && typeof window !== "undefined") {
        const cleanPath = endpoint.startsWith("/api")
          ? endpoint
          : `/api${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`;
        const token = localStorage.getItem("clipforge_token");
        const resp = await fetch(cleanPath, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(body),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw { response: { data } };
        }
        return data;
      }
      throw err;
    }
  };

  const login = async (email: string, password: string) => {
    const data = await postAuth("/auth/login", { email, password });
    const { access_token, user: userData } = data;
    setToken(access_token);
    setUser(userData);
    localStorage.setItem("clipforge_token", access_token);
    localStorage.setItem("clipforge_user", JSON.stringify(userData));
    localStorage.setItem("clipforge_last_email", userData.email);
    document.cookie = `clipforge_token=${access_token}; path=/; SameSite=Lax`;
    if (userData.role === "admin") {
      router.push(ADMIN_PANEL_PATH);
    } else {
      router.push("/dashboard");
    }
  };

  const googleLogin = async (
    emailOrCredential: string | { email?: string; name?: string; credential?: string; access_token?: string },
    name?: string
  ) => {
    let payload: any = {};
    if (typeof emailOrCredential === "string") {
      if (emailOrCredential.startsWith("ey") && emailOrCredential.length > 50) {
        payload = { credential: emailOrCredential };
      } else {
        payload = { email: emailOrCredential, name };
      }
    } else {
      payload = emailOrCredential;
    }
    const data = await postAuth("/auth/google-login", payload);
    const { access_token, user: userData } = data;
    setToken(access_token);
    setUser(userData);
    localStorage.setItem("clipforge_token", access_token);
    localStorage.setItem("clipforge_user", JSON.stringify(userData));
    localStorage.setItem("clipforge_last_email", userData.email);
    document.cookie = `clipforge_token=${access_token}; path=/; SameSite=Lax`;
    if (userData.role === "admin") {
      router.push(ADMIN_PANEL_PATH);
    } else {
      router.push("/dashboard");
    }
  };

  const sendOtp = async (email: string, userName: string = "Creator") => {
    return await postAuth("/auth/send-otp", { email, user_name: userName });
  };

  const verifyOtp = async (email: string, otpCode: string) => {
    return await postAuth("/auth/verify-otp", { email, otp_code: otpCode });
  };

  const demoLogin = async () => {
    const data = await postAuth("/auth/demo-login", {});
    const { access_token, user: userData } = data;
    setToken(access_token);
    setUser(userData);
    localStorage.setItem("clipforge_token", access_token);
    localStorage.setItem("clipforge_user", JSON.stringify(userData));
    localStorage.setItem("clipforge_last_email", userData.email);
    document.cookie = `clipforge_token=${access_token}; path=/; SameSite=Lax`;
    router.push("/dashboard");
  };

  const register = async (
    email: string,
    password: string,
    fullName: string,
    role: string = "creator",
    adminKey?: string,
    verificationCode?: string,
    languagePref: string = "en"
  ) => {
    const data = await postAuth("/auth/register", {
      email,
      password,
      full_name: fullName,
      role,
      admin_key: adminKey,
      verification_code: verificationCode,
      language_pref: languagePref,
    });
    const { access_token, user: userData } = data;
    setToken(access_token);
    setUser(userData);
    localStorage.setItem("clipforge_token", access_token);
    localStorage.setItem("clipforge_user", JSON.stringify(userData));
    localStorage.setItem("clipforge_last_email", userData.email);
    document.cookie = `clipforge_token=${access_token}; path=/; SameSite=Lax`;
    if (userData.role === "admin") {
      router.push(ADMIN_PANEL_PATH);
    } else {
      router.push("/dashboard");
    }
  };

  const logout = () => {
    api.post("/auth/logout").catch(() => {});
    setToken(null);
    setUser(null);
    localStorage.removeItem("clipforge_token");
    localStorage.removeItem("clipforge_user");
    document.cookie = "clipforge_token=; path=/; max-age=0; SameSite=Lax";
    router.push("/login");
  };

  const refreshUser = async () => {
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.user);
      localStorage.setItem("clipforge_user", JSON.stringify(res.data.user));
    } catch (e) {
      console.error("Failed to refresh user profile", e);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isLoading,
      login,
      googleLogin,
      sendOtp,
      verifyOtp,
      demoLogin,
      register,
      logout,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
