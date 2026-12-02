"use client";

import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export default function BrandLogo({ size = "md", showText = true }: BrandLogoProps) {
  const iconSize = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/clipforge-logo.png"
        alt="ClipForge AI Logo"
        className={`${iconSize} rounded-xl shadow-lg shadow-indigo-500/25 shrink-0 object-cover`}
      />
      {showText && (
        <span className={`${textSize} font-bold text-white tracking-tight whitespace-nowrap`}>
          ClipForge <span className="text-indigo-400">AI</span>
        </span>
      )}
    </span>
  );
}
