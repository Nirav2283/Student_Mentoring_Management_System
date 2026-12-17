"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function NotFoundActions() {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
      <Link
        href="/"
        className="inline-flex items-center justify-center rounded-full bg-neutral-950 text-white px-6 py-2.5 text-sm font-semibold hover:bg-neutral-800 transition-colors shadow-sm"
      >
        Go back home
      </Link>
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 px-6 py-2.5 text-sm font-semibold hover:bg-neutral-50 transition-colors cursor-pointer"
      >
        Go back
      </button>
    </div>
  );
}
