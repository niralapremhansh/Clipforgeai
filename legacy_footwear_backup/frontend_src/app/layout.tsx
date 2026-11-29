import "./globals.css";
import { StateProvider } from "../context/StateContext";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "StepLux | Enterprise Multi-Vendor Footwear Marketplace",
  description: "Explore premium sports, formal, and casual sneakers on India's elite multi-vendor footwear marketplace. Built with robust secure authentication, AI product suggestions, and live order tracking.",
  keywords: "shoes, sneakers, footwear, online shopping, nike, adidas, multivariant, premium, checkout",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased selection:bg-brand-600 selection:text-white">
        <StateProvider>
          {children}
        </StateProvider>
      </body>
    </html>
  );
}
