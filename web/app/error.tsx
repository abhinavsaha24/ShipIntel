"use client";

import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-4">
        <div className="mx-auto h-11 w-11 rounded-full bg-red-50 flex items-center justify-center">
          <AlertCircle className="h-5 w-5 text-red-600" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Something went wrong</h2>
          <p className="text-xs text-slate-600 mt-1">
            {error.message || "An unexpected error occurred while loading this view."}
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Try Again
        </button>
      </div>
    </div>
  );
}
