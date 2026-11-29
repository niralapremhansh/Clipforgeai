"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export interface CartItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  size: number;
  color: string;
  sellerId: string;
  storeName: string;
}

interface UserSession {
  id: string;
  name: string;
  email: string;
  role: "customer" | "seller" | "admin";
  walletBalance: number;
  rewardPoints: number;
  addresses?: {
    id: string;
    name: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefault: boolean;
  }[];
}

interface StateContextType {
  user: UserSession | null;
  token: string | null;
  cart: CartItem[];
  wishlist: { productId: string; name: string; image: string; price: number }[];
  comparison: string[];
  darkMode: boolean;
  login: (userData: UserSession, tokenStr: string) => void;
  logout: () => void;
  addToCart: (item: CartItem) => void;
  removeFromCart: (productId: string, size: number, color: string) => void;
  updateCartQuantity: (productId: string, size: number, color: string, qty: number) => void;
  clearCart: () => void;
  toggleWishlist: (product: { id: string; name: string; images: string[]; price: number }) => void;
  toggleComparison: (productId: string) => void;
  toggleDarkMode: () => void;
  refreshWallet: () => Promise<void>;
}

const StateContext = createContext<StateContextType | undefined>(undefined);

const API_BASE_URL = typeof window !== "undefined" ? "/api" : (process.env.INTERNAL_API_URL || "http://127.0.0.1:5000/api");

export const StateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<{ productId: string; name: string; image: string; price: number }[]>([]);
  const [comparison, setComparison] = useState<string[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(true);

  // Load state on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedToken = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");
      const storedCart = localStorage.getItem("cart");
      const storedWishlist = localStorage.getItem("wishlist");
      const storedTheme = localStorage.getItem("theme");

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      }
      if (storedCart) {
        setCart(JSON.parse(storedCart));
      }
      if (storedWishlist) {
        setWishlist(JSON.parse(storedWishlist));
      }
      if (storedTheme === "light") {
        setDarkMode(false);
        document.documentElement.classList.remove("dark");
      } else {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
    }
  }, []);

  const login = (userData: UserSession, tokenStr: string) => {
    setUser(userData);
    setToken(tokenStr);
    localStorage.setItem("token", tokenStr);
    localStorage.setItem("user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  };

  const addToCart = (item: CartItem) => {
    const nextCart = [...cart];
    const matchIndex = nextCart.findIndex(
      (i) => i.productId === item.productId && i.size === item.size && i.color === item.color
    );
    if (matchIndex >= 0) {
      nextCart[matchIndex].quantity += item.quantity;
    } else {
      nextCart.push(item);
    }
    setCart(nextCart);
    localStorage.setItem("cart", JSON.stringify(nextCart));
  };

  const removeFromCart = (productId: string, size: number, color: string) => {
    const nextCart = cart.filter(
      (i) => !(i.productId === productId && i.size === size && i.color === color)
    );
    setCart(nextCart);
    localStorage.setItem("cart", JSON.stringify(nextCart));
  };

  const updateCartQuantity = (productId: string, size: number, color: string, qty: number) => {
    const nextCart = cart.map((i) => {
      if (i.productId === productId && i.size === size && i.color === color) {
        return { ...i, quantity: qty };
      }
      return i;
    });
    setCart(nextCart);
    localStorage.setItem("cart", JSON.stringify(nextCart));
  };

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem("cart");
  };

  const toggleWishlist = (product: { id: string; name: string; images: string[]; price: number }) => {
    const index = wishlist.findIndex((w) => w.productId === product.id);
    let nextWishlist = [...wishlist];
    if (index >= 0) {
      nextWishlist = nextWishlist.filter((w) => w.productId !== product.id);
    } else {
      nextWishlist.push({
        productId: product.id,
        name: product.name,
        image: product.images[0],
        price: product.price,
      });
    }
    setWishlist(nextWishlist);
    localStorage.setItem("wishlist", JSON.stringify(nextWishlist));
  };

  const toggleComparison = (productId: string) => {
    setComparison((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        // limit comparison to 3 items max
        alert("You can compare up to 3 products at a time.");
        return prev;
      }
      return [...prev, productId];
    });
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const nextTheme = !prev;
      if (nextTheme) {
        document.documentElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
      }
      return nextTheme;
    });
  };

  const refreshWallet = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/orders/wallet`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser((prev) => {
          if (!prev) return null;
          const updated = {
            ...prev,
            walletBalance: data.walletBalance,
            rewardPoints: data.rewardPoints,
          };
          localStorage.setItem("user", JSON.stringify(updated));
          return updated;
        });
      }
    } catch (err) {
      console.error("Failed to refresh wallet status:", err);
    }
  };

  return (
    <StateContext.Provider
      value={{
        user,
        token,
        cart,
        wishlist,
        comparison,
        darkMode,
        login,
        logout,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        toggleWishlist,
        toggleComparison,
        toggleDarkMode,
        refreshWallet,
      }}
    >
      {children}
    </StateContext.Provider>
  );
};

export const useGlobalState = () => {
  const context = useContext(StateContext);
  if (!context) {
    throw new Error("useGlobalState must be used inside a StateProvider");
  }
  return context;
};
