"use client";

import React, { useEffect } from "react";
import Link from "next/link";

const STEP_COLUMNS = [
  { heightClass: "h-[76%]" },
  { heightClass: "h-[58%]" },
  { heightClass: "h-[43%]" },
  { heightClass: "h-[29%]" },
  { heightClass: "h-[19%]" },
  { heightClass: "h-[19%]" },
  { heightClass: "h-[29%]" },
  { heightClass: "h-[43%]" },
  { heightClass: "h-[58%]" },
  { heightClass: "h-[76%]" },
];

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-white text-neutral-950 font-sans relative overflow-hidden flex flex-col">
      <div
        aria-hidden="true"
        className="absolute inset-0 grid grid-cols-10 pointer-events-none"
      >
        {STEP_COLUMNS.map((col, idx) => (
          <div
            key={idx}
            className="relative h-full border-r border-neutral-200/70 last:border-r-0 flex items-end"
          >
            <div
              className={`w-full ${col.heightClass} bg-gradient-to-b from-amber-200/75 via-amber-400/90 to-amber-500`}
            />
          </div>
        ))}
      </div>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center">
          <img
            src="/Mentora.png"
            alt="Mentora"
            className="h-9 w-auto object-contain"
          />
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-full border border-neutral-300 bg-white/90 backdrop-blur-sm px-5 py-2 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 transition-colors"
        >
          Sign in
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-28 text-center">
        <h1 className="text-5xl sm:text-6xl font-black tracking-tight text-neutral-950">
          Something went wrong
        </h1>
        <p className="mt-4 max-w-md text-sm sm:text-base text-neutral-600 leading-relaxed">
          We ran into an unexpected issue while loading this page. Please try
          again or return home.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-full bg-neutral-950 text-white px-6 py-2.5 text-sm font-semibold hover:bg-neutral-800 transition-colors shadow-sm cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 px-6 py-2.5 text-sm font-semibold hover:bg-neutral-50 transition-colors"
          >
            Go back home
          </Link>
        </div>
      </main>
    </div>
  );
}
