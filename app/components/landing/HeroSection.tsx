"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";

export function HeroSection() {
  return (
    <section
      className="border-b"
      style={{
        backgroundColor: "var(--m-desk)",
        borderColor: "var(--m-rule)",
      }}
    >
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[calc(100dvh-4rem)] lg:max-h-[820px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 lg:py-14">
        <motion.div
          initial={{ opacity: 0.92, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="min-w-0"
        >
          <h1
            className="text-[clamp(2.4rem,4.5vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.03em]"
            style={{ color: "var(--m-ink)" }}
          >
            Structured student mentoring for every department
          </h1>

          <p
            className="mt-5 max-w-[46ch] text-base leading-relaxed sm:text-lg"
            style={{ color: "var(--m-ink-2)" }}
          >
            Coordinate mentor assignments, AI check-ins, attendance, parent
            updates, and printable records together.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#book-demo" className="m-btn-primary">
              Book a Demo
            </a>
            <a href="#product-preview" className="m-btn-secondary">
              Explore the product
            </a>
          </div>

          <p
            className="mt-5 text-sm"
            style={{ color: "var(--m-muted)" }}
          >
            Starting with one department?{" "}
            <Link
              href="/register"
              className="font-medium underline underline-offset-4 transition-opacity hover:opacity-75"
              style={{ color: "var(--m-ink)" }}
            >
              Create a pilot account
            </Link>
          </p>
        </motion.div>

        <motion.figure
          initial={{ opacity: 0.95, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="m-sheet min-w-0 overflow-hidden p-2 sm:p-2.5"
        >
          <div
            className="overflow-hidden rounded-[6px]"
            style={{ backgroundColor: "var(--m-sheet)" }}
          >
            <Image
              src="/landing/product-placeholder.png"
              alt="Mentora Admin Console dashboard displaying student and mentor counts, upcoming mentoring reminders, weekly mentoring activity, and the built-in AI assistant"
              width={1440}
              height={900}
              priority
              sizes="(max-width: 1024px) 100vw, 56vw"
              className="h-auto w-full object-contain"
            />
          </div>
          <figcaption
            className="mt-2 px-1.5 text-xs sm:text-[13px]"
            style={{ color: "var(--m-muted)" }}
          >
            Live Mentora Admin Console with reminders, weekly activity, and AI overview assistant.
          </figcaption>
        </motion.figure>
      </div>
    </section>
  );
}
