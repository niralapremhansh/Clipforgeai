import axios from "axios";

// In browser: always use same-origin relative path "" (HTTPS, zero mixed-content, zero CORS)
export const api = axios.create({
  baseURL: "",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 60000,
});

// Interceptor to ensure every client request is same-origin /api/...
api.interceptors.request.use((config) => {
  // In browser, force relative baseURL to avoid any accidental external or localhost domain
  if (typeof window !== "undefined") {
    config.baseURL = "";
  }

  if (config.url) {
    let cleanUrl = config.url;

    // Strip any localhost:5000 from URL if in browser
    if (typeof window !== "undefined" && cleanUrl.includes("localhost:5000")) {
      cleanUrl = cleanUrl.replace(/^https?:\/\/localhost:5000\/?/i, "/");
    }

    // Ensure it starts with /api/
    if (cleanUrl.startsWith("/auth/")) {
      config.url = `/api${cleanUrl}`;
    } else if (cleanUrl.startsWith("auth/")) {
      config.url = `/api/${cleanUrl}`;
    } else if (cleanUrl.startsWith("/chat/")) {
      config.url = `/api${cleanUrl}`;
    } else if (cleanUrl.startsWith("chat/")) {
      config.url = `/api/${cleanUrl}`;
    } else if (!cleanUrl.startsWith("/api/") && !cleanUrl.startsWith("http")) {
      config.url = `/api/${cleanUrl.replace(/^\//, "")}`;
    } else {
      config.url = cleanUrl;
    }
  }

  if (typeof window !== "undefined") {
    const token = localStorage.getItem("clipforge_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Module-level guard to prevent multiple duplicate redirects on concurrent 401 responses
let isRedirecting = false;

// Handle transient Network Errors (e.g. Next.js dev cold-compile) and 401 Unauthorized globally
api.interceptors.response.use(
  (response) => {
    if (typeof window !== "undefined") {
      const method = String(response.config?.method || "get").toLowerCase();
      const url = String(response.config?.url || "");
      if (
        ["post", "put", "patch", "delete"].includes(method) &&
        (url.includes("/projects") || url.includes("/clips") || url.includes("/render"))
      ) {
        try {
          sessionStorage.removeItem("clipforge_usage_cache");
          window.dispatchEvent(new Event("clipforge:usage-updated"));
        } catch {}
      }
    }
    return response;
  },
  async (error) => {
    const config = error.config as any;
    if (
      !error.response &&
      (error.code === "ERR_NETWORK" || error.message === "Network Error") &&
      config &&
      !config.__retried &&
      String(config.method || "get").toLowerCase() === "get"
    ) {
      config.__retried = true;
      await new Promise((r) => setTimeout(r, 400));
      return api(config);
    }

    if (error.response?.status === 401 && typeof window !== "undefined") {
      const path = window.location.pathname;

      // Clean up invalid credentials from storage
      localStorage.removeItem("clipforge_token");
      localStorage.removeItem("clipforge_user");

      // Only redirect to login if the user was on a protected dashboard page
      if (path.startsWith("/dashboard")) {
        if (!isRedirecting) {
          isRedirecting = true;
          window.location.replace("/login?expired=1");
          setTimeout(() => {
            isRedirecting = false;
          }, 3000);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
