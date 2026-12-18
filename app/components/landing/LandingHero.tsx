"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Play, ArrowRight, Mic, Sparkles, MousePointer2, X, Film } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export function LandingHero() {
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <section className="relative bg-white pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-8 border-b border-slate-100 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        {/* Centered Headline + CTAs */}
        <div className="max-w-3xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-4 py-1.5 text-xs font-bold text-[#0B2239] mb-6"
          >
            <Sparkles className="size-3.5 text-amber-500" />
            Built for Universities, Colleges &amp; NAAC/NBA Mentoring Audits
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.14]"
          >
            <span className="block text-[#0B2239]">
              Every student deserves a mentor.
            </span>
            <span className="block text-slate-700 font-extrabold mt-1.5">
              Every mentor deserves better tools.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto"
          >
            Manage student mentoring, conduct AI-powered check-ins, track academic
            progress and simplify faculty paperwork through one connected platform.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          >
            <a href="#book-demo">
              <Button className="h-12 rounded-full px-7 text-sm sm:text-base font-bold bg-amber-400 text-[#0B2239] hover:bg-amber-300 shadow-md gap-2">
                Book a Free Demo
                <ArrowRight className="size-4" />
              </Button>
            </a>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVideoOpen(true)}
              className="h-12 rounded-full px-7 text-sm sm:text-base font-bold border-slate-300 text-[#0B2239] bg-white hover:bg-slate-50 gap-2"
            >
              <Play className="size-4 fill-amber-400 text-amber-500" />
              Watch Product Video
            </Button>
          </motion.div>

          <p className="mt-4 text-xs text-slate-500 font-medium">
            Ready to launch?{" "}
            <Link href="/register" className="text-[#0B2239] font-bold underline underline-offset-4 hover:text-amber-600">
              Get started now
            </Link>{" "}
            or explore the interactive tour below.
          </p>
        </div>

        {/* Animated Dashboard Showcase with Yellow Glow + Floating AI Preview */}
        <div className="relative mt-14 sm:mt-16 max-w-5xl mx-auto">
          {/* Subtle yellow gradient glow behind dashboard */}
          <div className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-amber-300/35 via-yellow-200/25 to-sky-200/20 blur-3xl" />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.18 }}
            className="relative rounded-3xl border border-slate-200/90 bg-white p-2.5 sm:p-4 shadow-2xl overflow-hidden"
          >
            {/* Browser chrome bar with Mentora logo */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 mb-2">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-rose-400" />
                <span className="size-2.5 rounded-full bg-amber-400" />
                <span className="size-2.5 rounded-full bg-emerald-400" />
              </div>
              <Image
                src="/Mentora.png"
                alt="Mentora"
                width={100}
                height={26}
                unoptimized
                className="h-5 w-auto object-contain"
              />
              <span className="text-[11px] font-semibold text-slate-400">
                Live Campus Workspace
              </span>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
              <motion.div
                animate={{ scale: [1, 1.025, 1] }}
                transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              >
                <Image
                  src="/landing/Attendance.png"
                  alt="Mentora Dashboard Preview"
                  width={1360}
                  height={760}
                  unoptimized
                  className="w-full h-auto object-cover"
                />
              </motion.div>

              {/* Animated Cursor */}
              <motion.div
                aria-hidden="true"
                animate={{
                  x: [120, 360, 480, 220, 120],
                  y: [90, 160, 120, 210, 90],
                }}
                transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
                className="hidden md:block absolute top-8 left-8 z-20 pointer-events-none drop-shadow-lg"
              >
                <MousePointer2 className="size-6 text-[#0B2239] fill-amber-400" />
              </motion.div>
            </div>
          </motion.div>

          {/* Floating AI Conversation + Audio Waveform Card */}
          <motion.div
            initial={{ opacity: 0, x: 20, y: 20 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="hidden md:block absolute -bottom-8 -right-4 lg:-right-8 w-80 rounded-2xl bg-[#0B2239] text-white p-4 shadow-2xl border border-white/15 z-30"
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Mic className="size-3.5" /> AI Voice Check-in
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                Stress: LOW
              </span>
            </div>

            {/* Animated Waveform */}
            <div className="flex items-center gap-1 h-7 mb-2.5 px-2 rounded-lg bg-white/5">
              {Array.from({ length: 20 }).map((_, idx) => (
                <motion.span
                  key={idx}
                  animate={{ height: ["25%", "90%", "35%"] }}
                  transition={{
                    duration: 0.9,
                    repeat: Infinity,
                    delay: idx * 0.06,
                    ease: "easeInOut",
                  }}
                  className="flex-1 rounded-full bg-amber-400"
                />
              ))}
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">
              &ldquo;Prepared Sem 5 project presentation, need guidance on internship interviews.&rdquo;
            </p>
          </motion.div>
        </div>
      </div>

      {/* Product Video Modal (Placeholder ready for user's own MP4 / embed) */}
      <AnimatePresence>
        {videoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setVideoOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-3xl bg-[#0B2239] border border-white/15 overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                <div className="flex items-center gap-2.5 text-white font-bold text-sm">
                  <Film className="size-4 text-amber-400" />
                  Mentora Product Walkthrough
                </div>
                <button
                  type="button"
                  onClick={() => setVideoOpen(false)}
                  aria-label="Close video modal"
                  className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* VIDEO PLACEHOLDER: Replace src="/your-video.mp4" with your uploaded MP4 in public/ */}
              <div className="aspect-video bg-slate-950 flex flex-col items-center justify-center text-center p-8">
                <div className="size-16 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center mb-4">
                  <Play className="size-7 text-amber-400 fill-amber-400" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  Product Video Placeholder
                </h3>
                <p className="text-sm text-slate-400 max-w-md mt-2">
                  Drop your promotional MP4 file into{" "}
                  <code className="text-amber-300">public/mentora-demo.mp4</code>{" "}
                  and swap this placeholder with a{" "}
                  <code className="text-amber-300">&lt;video controls src=&quot;/mentora-demo.mp4&quot; /&gt;</code>{" "}
                  tag.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
