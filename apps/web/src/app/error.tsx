"use client";

import React, { useEffect } from "react";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ error, reset }: ErrorProps) {
  useEffect(() => {
    // Log the error to an enterprise monitoring service
    console.error("Root Application Boundary Error Caught:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 font-sans">
      {/* Background glow effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[40%] -left-[30%] w-[80%] h-[80%] rounded-full bg-red-950/20 blur-[120px]" />
        <div className="absolute -bottom-[40%] -right-[30%] w-[80%] h-[80%] rounded-full bg-purple-950/15 blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-md w-full bg-slate-900/60 backdrop-blur-xl border border-red-500/20 rounded-2xl p-8 text-center shadow-2xl shadow-red-950/10">
        {/* Warning Icon */}
        <div className="w-16 h-16 rounded-full bg-red-950/40 border border-red-500/30 flex items-center justify-center mx-auto mb-6">
          <svg
            className="w-8 h-8 text-red-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        <h1 className="text-2xl font-bold font-display tracking-tight text-white mb-2">
          Something went wrong
        </h1>
        
        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
          An unexpected exception has occurred in the application shell. FilmAI Studio safety sub-layer has contained the fault.
        </p>

        {error.message && (
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 mb-6 text-left overflow-auto max-h-40">
            <span className="text-xs text-red-400 font-mono block mb-1">Error Message:</span>
            <code className="text-xs font-mono text-slate-300 break-words">{error.message}</code>
            {error.digest && (
              <span className="text-[10px] text-slate-500 font-mono block mt-2">
                Digest: {error.digest}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-medium text-sm transition-all duration-200 shadow-lg shadow-red-950/50 focus:outline-none focus:ring-2 focus:ring-red-500/50"
          >
            Try Again
          </button>
          
          <button
            onClick={() => {
              window.location.href = "/";
            }}
            className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-slate-500/50"
          >
            Go to Safety
          </button>
        </div>
      </div>
    </div>
  );
}
