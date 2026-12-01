import React from "react";

export function ShipIntelLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#1E293B" />
      <path
        d="M18 6L28 11.5V22.5L18 28L8 22.5V11.5L18 6Z"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M8 11.5L18 17L28 11.5" stroke="#38BDF8" strokeWidth="1.75" />
      <path d="M18 17V28" stroke="#38BDF8" strokeWidth="1.75" />
      <path
        d="M11 22L15 18.5L19 20.5L25 14"
        stroke="#10B981"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="14" r="2" fill="#10B981" />
    </svg>
  );
}
