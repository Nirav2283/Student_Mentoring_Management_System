"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { subscribeLoading } from "../store/Loadingstore";

export function GlobalLoader() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = subscribeLoading((active) => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }

      if (!active) {
        setIsVisible(false);
        return;
      }

      // Avoid flashing the full-screen backdrop on instant prefetched transitions
      timer = setTimeout(() => {
        setIsVisible(true);
      }, 120);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="global-loader-backdrop" aria-label="Loading" aria-busy="true">
      <div className="global-loader-spinner">
        <Image
          src="/Mentora_Logo.svg"
          unoptimized
          alt=""
          width={44}
          height={44}
          className="global-loader-icon"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
