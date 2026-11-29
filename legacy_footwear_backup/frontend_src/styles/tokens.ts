export const designTokens = {
  colors: {
    brandBlue: {
      50: "#eff6ff",
      100: "#dbeafe",
      500: "#2563eb",
      600: "#1d4ed8",
      700: "#1e40af",
    },
    marketYellow: {
      50: "#fffbeb",
      300: "#fcd34d",
      400: "#fbbf24",
      500: "#f59e0b",
    },
    success: "#16a34a",
    danger: "#dc2626",
    ink: "#0f172a",
    muted: "#64748b",
    border: "#e2e8f0",
  },
  typography: {
    sans: "Inter, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
    display: "Outfit, Inter, system-ui, sans-serif",
  },
  spacing: {
    1: "0.25rem",
    2: "0.5rem",
    3: "0.75rem",
    4: "1rem",
    5: "1.25rem",
    6: "1.5rem",
    8: "2rem",
  },
  radii: {
    sm: "0.25rem",
    md: "0.5rem",
    lg: "0.75rem",
  },
} as const;
