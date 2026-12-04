"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/app/components/ui/button";
import {
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  Code2,
  FileText,
  GraduationCap,
  Heart,
  Mic,
  Repeat,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";

const DOT_GRID_STYLE: React.CSSProperties = {
  backgroundImage:
    "radial-gradient(rgba(255, 255, 255, 0.14) 1.25px, transparent 1.25px)",
  backgroundSize: "18px 18px",
};

function FeatureBadgeIcon({
  icon: Icon,
}: {
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="size-12 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center mb-5 shadow-xs">
      <Icon className="size-5 text-[#0B2239]" />
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5 text-[15px] text-slate-600 leading-relaxed">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <span className="mt-2 size-1.5 rounded-full bg-[#0B2239] shrink-0" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/* ──────────────────────── Visual 1: AI Voice Pre-Mentoring (Framed Product Card) ──────────────────────── */
function VoiceCheckinVisual() {
  return (
    <div
      className="relative w-full h-[320px] sm:h-[360px] rounded-3xl bg-[#0B2239] overflow-hidden shadow-xl flex items-end justify-center pt-10 px-4 sm:px-7"
      style={DOT_GRID_STYLE}
    >
      {/* Subtle top spotlight over dot grid */}
      <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-52 rounded-full bg-sky-300/10 blur-3xl" />

      {/* Translucent frosted outer frame + crisp product screenshot matching theme */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-[500px] rounded-t-3xl bg-white/15 p-2 pb-0 backdrop-blur-xs shadow-[0_-14px_45px_rgba(0,0,0,0.45)] border border-white/15 border-b-0"
      >
        <div className="relative overflow-hidden rounded-t-2xl bg-[#0a0a0a]">
          <Image
            src="/landing/software-right-1.png?v=2"
            alt="Mentora AI Live Voice Pre-Mentoring Call"
            width={1255}
            height={640}
            unoptimized
            className="w-full h-auto object-cover object-top"
          />
          {/* Bottom vignette fade blending smoothly into the #0B2239 card base */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B2239] via-[#0B2239]/55 to-transparent" />
        </div>
      </motion.div>

      {/* Extra bottom edge blend across the card base */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0B2239] to-transparent z-20" />
    </div>
  );
}

/* ──────────────────────── Visual 2: Mentoring Lifecycle (Orbital Nodes) ──────────────────────── */
function LifecycleOrbitalVisual() {
  const nodes = [
    {
      label: "AI Voice Check-ins",
      icon: Mic,
      position: "top-6 right-5 sm:top-7 sm:right-10",
    },
    {
      label: "Smart Pairing",
      icon: Users,
      position: "top-[40%] left-3 sm:left-7",
    },
    {
      label: "1-on-1 Sessions",
      icon: Calendar,
      position: "bottom-[26%] right-3 sm:right-7",
    },
    {
      label: "Progress Review",
      icon: TrendingUp,
      position: "bottom-5 left-10 sm:bottom-6 sm:left-20",
    },
  ];

  return (
    <div className="relative w-full h-[360px] sm:h-[400px] rounded-3xl bg-[#0B2239] overflow-hidden shadow-xl flex items-center justify-center">
      {/* Subtle concentric orbital rings */}
      <div className="absolute size-[230px] sm:size-[255px] rounded-full border border-white/15" />
      <div className="absolute size-[340px] sm:size-[390px] rounded-full border border-white/10" />

      {/* Center white emblem circle */}
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="relative z-10 size-24 sm:size-28 rounded-full bg-white shadow-[0_0_40px_rgba(245,158,11,0.28)] ring-4 ring-amber-400/50 flex items-center justify-center"
      >
        <Image
          src="/favicon.svg"
          alt="Mentora Core"
          width={56}
          height={56}
          unoptimized
          className="size-12 sm:size-14 object-contain"
        />
      </motion.div>

      {/* Orbiting amber pill nodes */}
      {nodes.map((node, idx) => {
        const Icon = node.icon;
        return (
          <motion.div
            key={node.label}
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.1 * (idx + 1) }}
            whileHover={{ y: -2, scale: 1.03 }}
            className={`absolute ${node.position} z-20 flex items-center gap-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0B2239] px-4 py-2.5 shadow-lg shadow-black/25 transition-colors cursor-default`}
          >
            <span className="size-7 rounded-full border border-[#0B2239]/25 bg-amber-300/60 flex items-center justify-center shrink-0">
              <Icon className="size-3.5 text-[#0B2239]" />
            </span>
            <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
              {node.label}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}

/* ──────────────────────── Visual 3: AI Admin Intelligence (Framed MentoraAI Card) ──────────────────────── */
function AdminCopilotVisual() {
  return (
    <div
      className="relative w-full h-[360px] sm:h-[400px] rounded-3xl bg-[#0B2239] overflow-hidden shadow-xl flex items-end justify-center pt-8 px-4 sm:px-8"
      style={DOT_GRID_STYLE}
    >
      {/* Subtle top spotlight over dot grid */}
      <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-52 rounded-full bg-sky-300/10 blur-3xl" />

      {/* Translucent frosted outer frame + real MentoraAI.png screenshot */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-[330px] sm:max-w-[355px] rounded-t-3xl bg-white/15 p-2 pb-0 backdrop-blur-xs shadow-[0_-14px_45px_rgba(0,0,0,0.45)] border border-white/15 border-b-0"
      >
        <div className="relative overflow-hidden rounded-t-2xl bg-white">
          <Image
            src="/landing/MentoraAI.png?v=1"
            alt="Mentora AI Admin Intelligence Assistant"
            width={790}
            height={742}
            unoptimized
            className="w-full h-auto object-cover object-top"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B2239]/85 via-[#0B2239]/35 to-transparent" />
        </div>
      </motion.div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0B2239] to-transparent z-20" />
    </div>
  );
}

/* ──────────────────────── Visual 4: Real-Time Dashboard (Framed Attendance Card) ──────────────────────── */
function RealTimeDashboardVisual() {
  return (
    <div
      className="relative w-full h-[360px] sm:h-[400px] rounded-3xl bg-[#0B2239] overflow-hidden shadow-xl flex items-end justify-center pt-8 px-5 sm:px-8"
      style={DOT_GRID_STYLE}
    >
      {/* Subtle top spotlight over dot grid */}
      <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-52 rounded-full bg-sky-300/10 blur-3xl" />

      {/* Translucent frosted outer frame + real Attendance.png screenshot */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-[265px] sm:max-w-[285px] rounded-t-3xl bg-white/15 p-2 pb-0 backdrop-blur-xs shadow-[0_-14px_45px_rgba(0,0,0,0.45)] border border-white/15 border-b-0"
      >
        <div className="relative overflow-hidden rounded-t-2xl bg-white">
          <Image
            src="/landing/Attendance.png?v=1"
            alt="Mentora Real-time Attendance Participation Breakdown"
            width={436}
            height={526}
            unoptimized
            className="w-full h-auto object-cover object-top"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B2239]/85 via-[#0B2239]/35 to-transparent" />
        </div>
      </motion.div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0B2239] to-transparent z-20" />
    </div>
  );
}

/* ──────────────────────── Main Landing Page Client Component ──────────────────────── */
export default function LandingPageClient({
  stats: _stats,
}: {
  stats?: {
    mentors: number;
    sessions: number;
    universities: number;
    satisfaction: number;
  };
}) {
  void _stats;
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="bg-white text-[#0B2239] font-sans overflow-x-hidden min-h-screen flex flex-col selection:bg-amber-300 selection:text-[#0B2239]">
      {/* ─── Clean Minimal Header (Logo Leftmost, Login & Sign Up Rightmost) ─── */}
      <header className="w-full sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-100">
        <div className="w-full px-6 sm:px-12 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex items-center justify-center size-13 rounded-xl shadow-xs overflow-hidden">
              <Image
                src="/favicon.svg"
                alt="Mentora"
                width={26}
                height={26}
                unoptimized
                className="w-9.5 h-9.5 object-contain"
              />
            </div>
            <span className="text-[#0B2239] text-3xl font-extrabold tracking-tight">
              Mentora<span className="text-amber-500">.</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button
                variant="outline"
                className="h-10 rounded-full px-6 text-sm font-semibold border-slate-300 text-[#0B2239] bg-white hover:bg-slate-100"
              >
                Login
              </Button>
            </Link>
            <Link href="/register">
              <Button className="h-10 rounded-full px-6 text-sm font-bold bg-amber-400 text-[#0B2239] hover:bg-amber-300 shadow-xs">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ─── Right Floating Edge Tab (inspired by demo "Talk to us") ─── */}
      <Link
        href="/register"
        className="hidden sm:flex fixed right-0 top-1/2 -translate-y-1/2 z-40 items-center justify-center bg-amber-400 hover:bg-amber-300 text-[#0B2239] font-bold text-xs tracking-wide px-2.5 py-4 rounded-l-xl shadow-lg transition-colors"
        style={{ writingMode: "vertical-rl" }}
      >
        Start Free Setup
      </Link>

      {/* ─── Floating Back-to-Top Dark Circle Button ─── */}
      {showScrollTop && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={scrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-40 size-11 rounded-full bg-[#0B2239] hover:bg-[#143557] text-white shadow-xl flex items-center justify-center transition-colors cursor-pointer"
        >
          <ArrowUp className="size-4" />
        </motion.button>
      )}

      <main className="flex-grow">
        {/* ═══════════════ Clean Editorial Hero Section with Laptop Showcase ═══════════════ */}
        <section className="relative bg-white pt-12 sm:pt-16 pb-10 sm:pb-14 px-4 sm:px-8 border-b border-slate-100 overflow-hidden">
          <div className="max-w-6xl mx-auto">
            {/* Two-line crisp headline + single centered CTA */}
            <div className="max-w-3xl mx-auto text-center">
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.15]"
              >
                <span className="block text-[#0B2239]">
                  Mentor students with AI.
                </span>
                <span className="block text-slate-400 font-bold mt-1">
                  Check in early. Stay in control.
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto"
              >
                Mentora transforms how{" "}
                <span className="font-semibold text-[#0B2239]">Admins</span>{" "}
                lead,{" "}
                <span className="font-semibold text-[#0B2239]">Mentors</span>{" "}
                guide, and{" "}
                <span className="font-semibold text-[#0B2239]">Students</span>{" "}
                grow — with intelligent, real-time AI voice check-ins and
                mentoring infrastructure built for modern campuses and
                universities.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.12 }}
                className="mt-7 flex justify-center"
              >
                <Link href="/register">
                  <Button
                    size="lg"
                    className="bg-amber-400 hover:bg-amber-300 text-[#0B2239] font-bold rounded-full px-8 h-11 shadow-md shadow-amber-400/25 text-sm sm:text-base"
                  >
                    Get start now
                    <ArrowRight className="size-4" />
                  </Button>

                </Link>
              </motion.div>
            </div>

            {/* Laptop Product Mockup + Soft-Faded Flanking Software Screens */}
            <div className="relative mt-12 sm:mt-14 max-w-7xl mx-auto flex items-center justify-center">
              {/* Left software screenshots (public/landing/software-left-1.png & software-left-2.png) */}
              <div
                aria-hidden="true"
                className="hidden md:flex flex-col gap-5 absolute left-0 lg:left-2 top-1/2 -translate-y-1/2 z-0 w-56 lg:w-72 pointer-events-none select-none"
              >
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-1.5 shadow-md opacity-45 -translate-x-2">
                  <Image
                    src="/landing/software-left-1.png?v=2"
                    alt=""
                    width={1362}
                    height={507}
                    unoptimized
                    className="w-full h-auto rounded-xl object-contain"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-1.5 shadow-md opacity-40 translate-x-2">
                  <Image
                    src="/landing/software-left-2.png?v=2"
                    alt=""
                    width={1282}
                    height={398}
                    unoptimized
                    className="w-full h-auto rounded-xl object-contain"
                  />
                </div>
                <div className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-white via-white/60 to-transparent" />
              </div>

              {/* Right software screenshots (public/landing/software-right-1.png & software-right-2.png) */}
              <div
                aria-hidden="true"
                className="hidden md:flex flex-col gap-5 absolute right-0 lg:right-2 top-1/2 -translate-y-1/2 z-0 w-56 lg:w-72 pointer-events-none select-none"
              >
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-1.5 shadow-md opacity-45 translate-x-2">
                  <Image
                    src="/landing/software-right-1.png?v=2"
                    alt=""
                    width={1255}
                    height={640}
                    unoptimized
                    className="w-full h-auto rounded-xl object-contain"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white p-1.5 shadow-md opacity-40 -translate-x-2">
                  <Image
                    src="/landing/software-right-2.png?v=2"
                    alt=""
                    width={812}
                    height={668}
                    unoptimized
                    className="w-full h-auto rounded-xl object-contain"
                  />
                </div>
                <div className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-white via-white/60 to-transparent" />
              </div>

              {/* Center MacBook Pro Frame with replaceable /landing/product-placeholder.png */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.16 }}
                className="relative z-10 w-full max-w-[700px] mx-auto px-2 sm:px-6"
              >
                {/* Laptop Lid / Bezel */}
                <div className="relative rounded-t-2xl sm:rounded-t-[24px] bg-[#111827] p-2 sm:p-3.5 shadow-[0_32px_80px_-18px_rgba(11,34,57,0.35)] border border-slate-700/80">
                  {/* Top camera notch dot */}
                  <div className="mx-auto mb-1.5 sm:mb-2 w-14 h-2.5 rounded-full bg-black/70 flex items-center justify-center">
                    <span className="size-1 rounded-full bg-slate-600" />
                  </div>
                  {/* Screen Image Slot */}
                  <div className="relative aspect-[1024/485] w-full overflow-hidden rounded-lg sm:rounded-xl bg-white border border-white/10">
                    <Image
                      src="/landing/product-placeholder.png?v=2"
                      alt="Mentora Dashboard Preview"
                      width={1024}
                      height={485}
                      unoptimized
                      priority
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
                {/* Metallic Laptop Base / Lip */}
                <div className="relative mx-auto w-[106%] -ml-[3%] h-3.5 sm:h-4 rounded-b-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 shadow-[0_14px_30px_rgba(15,23,42,0.18)] flex justify-center">
                  <div className="w-20 sm:w-24 h-1.5 rounded-b-md bg-slate-400/80" />
                </div>

                {/* Floating AI Status Card overlapping bottom-right of laptop */}
                {/* <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.34 }}
                  className="hidden sm:block absolute -bottom-2 right-0 lg:-right-12 z-30 w-60 rounded-2xl bg-white p-4 shadow-[0_24px_60px_rgba(11,34,57,0.18)] border border-slate-100"
                >
                  <div className="absolute -top-4 left-4 size-9 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center">
                    <AudioLines className="size-4 text-[#0B2239]" />
                    <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-amber-500" />
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Voice check-in</span>
                      <span className="font-bold text-[#0B2239]">#314</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Stress triage</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                        LOW
                      </span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-slate-500">
                      <span>AI Summary</span>
                      <span className="font-bold text-[#0B2239]">
                        Synced
                      </span>
                    </div>
                  </div>
                </motion.div> */}
              </motion.div>
            </div>
          </div>
        </section>

        {/* ═══════════════ Alternating Feature Showcase Rows ═══════════════ */}
        <section className="py-16 sm:py-24 px-4 sm:px-8">
          <div className="max-w-6xl mx-auto space-y-20 sm:space-y-28">
            {/* ─── Row 1: Visual Left | Text Right (AI Voice Pre-Mentoring) ─── */}
            <div
              id="ai-voice"
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center scroll-mt-24"
            >
              <div className="lg:col-span-6">
                <VoiceCheckinVisual />
              </div>
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-6 lg:pl-4"
              >
                <FeatureBadgeIcon icon={FileText} />
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight mb-4">
                  AI Voice Pre-Mentoring Ready
                </h2>
                <BulletList
                  items={[
                    "Natural voice & text check-ins before 1-on-1 sessions",
                    "Automated stress-level & learner-pace detection",
                    "Structured transcripts & meeting agendas for mentors",
                    "Instant pre-session briefing notes with zero manual prep",
                  ]}
                />
              </motion.div>
            </div>

            {/* ─── Row 2: Text Left | Visual Right (Mentoring Lifecycle) ─── */}
            <div
              id="lifecycle"
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center scroll-mt-24"
            >
              <motion.div
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-6 order-2 lg:order-1 lg:pr-4"
              >
                <FeatureBadgeIcon icon={GraduationCap} />
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight mb-4">
                  Mentor &amp; Student Management
                </h2>
                <BulletList
                  items={[
                    "Digital college onboarding & role-based portals",
                    "Smart mentor-student pairing and caseload tracking",
                    "1-on-1 session scheduling, attendance & follow-up logs",
                    "Automated email reminders & student feedback loops",
                  ]}
                />
              </motion.div>
              <div className="lg:col-span-6 order-1 lg:order-2">
                <LifecycleOrbitalVisual />
              </div>
            </div>

            {/* ─── Row 3: Visual Left | Text Right (AI Admin Copilot) ─── */}
            <div
              id="ai-copilot"
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center scroll-mt-24"
            >
              <div className="lg:col-span-6">
                <AdminCopilotVisual />
              </div>
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-6 lg:pl-4"
              >
                <FeatureBadgeIcon icon={Sparkles} />
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight mb-4">
                  AI Admin Intelligence
                </h2>
                <BulletList
                  items={[
                    "Ask natural-language questions over live college data",
                    "Identify unassigned students and mentor overload instantly",
                    "Flag HIGH-stress or absent student sessions automatically",
                    "Assign mentors & send reminders directly from chat",
                  ]}
                />
              </motion.div>
            </div>

            {/* ─── Row 4: Text Left | Visual Right (Real-Time Dashboard) ─── */}
            <div
              id="dashboard"
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center scroll-mt-24"
            >
              <motion.div
                initial={{ opacity: 0, x: -24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-6 order-2 lg:order-1 lg:pr-4"
              >
                <FeatureBadgeIcon icon={Code2} />
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight mb-4">
                  Real-time Dashboard
                </h2>
                <BulletList
                  items={[
                    "Live college mentoring & attendance visibility",
                    "Audit-ready session transcripts and mentor notes",
                    "Multi-college isolation with dedicated admin, mentor & student views",
                  ]}
                />
              </motion.div>
              <div className="lg:col-span-6 order-1 lg:order-2">
                <RealTimeDashboardVisual />
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════ Before vs With Mentora Comparison Section ═══════════════ */}
        <section className="px-4 sm:px-8 pb-20">
          <div className="max-w-6xl mx-auto rounded-3xl bg-[#0B2239] text-white px-5 py-12 sm:px-12 sm:py-16 shadow-2xl">
            {/* Top pill + heading */}
            <div className="text-center max-w-2xl mx-auto">
              {/* <div className="inline-flex items-center gap-2 rounded-full bg-white text-[#0B2239] px-4 py-1 text-xs font-semibold shadow-sm mb-5">
                <Sparkles className="size-3.5 text-amber-500" />
                What makes the difference
              </div> */}
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                What This Means for Your Entire Campus
              </h2>
              <p className="mt-3 text-slate-300 text-sm sm:text-base">
                Mentora replaces fragmented spreadsheets with an AI-powered
                unified mentoring core.
              </p>
            </div>

            {/* Comparison Columns */}
            <div className="mt-10 sm:mt-12 flex flex-col lg:flex-row items-stretch justify-center gap-6 lg:gap-5">
              {/* Before Mentora */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45 }}
                className="flex-1"
              >
                <div className="flex items-center gap-3 mb-4 px-1">
                  <span className="size-8 rounded-lg bg-rose-100 text-rose-500 flex items-center justify-center shrink-0 shadow-xs">
                    <X className="size-4 stroke-[2.5]" />
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-rose-400">
                      Before Mentora
                    </h3>
                    <p className="text-xs text-slate-300">
                      Manual, Fragmented, Reactive
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-rose-400/40 bg-rose-500/5 p-3 sm:p-4 space-y-2.5">
                  {[
                    "Manual attendance logs across disconnected sheets",
                    "No visibility into student stress before sessions",
                    "Ad-hoc meeting prep with missing student history",
                    "Mentor caseloads & unassigned students tracked late",
                    "Reactive intervention only after issues escalate",
                  ].map((item) => (
                    <div
                      key={item}
                      className="rounded-xl bg-white text-[#0B2239] px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-3 shadow-sm"
                    >
                      <X className="size-4 text-rose-400 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Center Arrow Connector */}
              <div className="hidden lg:flex items-center justify-center pt-10">
                <div className="size-9 rounded-full bg-white text-[#0B2239] shadow-lg flex items-center justify-center">
                  <ArrowRight className="size-4" />
                </div>
              </div>

              {/* With Mentora */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: 0.1 }}
                className="flex-1"
              >
                <div className="flex items-center gap-3 mb-4 px-1">
                  <span className="size-8 rounded-lg bg-white text-[#0B2239] flex items-center justify-center shrink-0 shadow-xs">
                    <Check className="size-4 stroke-[2.5]" />
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      With Mentora
                    </h3>
                    <p className="text-xs text-slate-300">
                      Automated, Unified, Proactive
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-sky-400/40 bg-sky-500/5 p-3 sm:p-4 space-y-2.5">
                  {[
                    "AI Voice pre-mentoring check-ins",
                    "Early LOW / MEDIUM / HIGH stress triage alerts",
                    "Auto-generated mentor agendas before every session",
                    "AI Admin for instant stats & mentor pairing",
                    "Proactive student support backed by live analytics",
                  ].map((item) => (
                    <div
                      key={item}
                      className="rounded-xl bg-white text-[#0B2239] px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-3 shadow-sm"
                    >
                      <Check className="size-4 text-sky-500 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ═══════════════ Student Outcomes 4-Column Section ═══════════════ */}
        <section className="bg-[#F7F9FC] py-16 sm:py-24 px-4 sm:px-8 border-t border-slate-100">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-3xl mx-auto">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
                Better Systems Deliver Better Student Outcomes
              </h2>
              <p className="mt-3 text-slate-500 text-sm sm:text-base">
                When your campus operates with precision, every student
                experiences the difference.
              </p>
            </div>

            <div className="mt-12 sm:mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                {
                  icon: Zap,
                  title: "Faster Intervention",
                  desc: "AI pre-mentoring check-ins capture agenda items and stress signals early, reducing manual prep and wait times for guidance.",
                },
                {
                  icon: ShieldCheck,
                  title: "Accurate Records",
                  desc: "Automated transcripts and structured session logs eliminate manual note-taking mistakes across every student interaction.",
                },
                {
                  icon: Repeat,
                  title: "Consistent Guidance",
                  desc: "Every student receives the same high standard of structured mentoring, regardless of department, batch, or faculty workload.",
                },
                {
                  icon: Heart,
                  title: "Stronger Student Trust",
                  desc: "Proactive wellbeing alerts, transparent feedback loops, and private campus-scoped data build lasting student confidence.",
                },
              ].map((outcome, idx) => {
                const Icon = outcome.icon;
                return (
                  <motion.div
                    key={outcome.title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: idx * 0.08 }}
                    className="border-t border-slate-300/70 pt-6"
                  >
                    <div className="size-8 rounded-lg bg-slate-200/70 text-[#0B2239] flex items-center justify-center mb-4">
                      <Icon className="size-4" />
                    </div>
                    <h3 className="text-lg font-bold text-[#0B2239] mb-2">
                      {outcome.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {outcome.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* ─── Footer ─── */}
      <footer className="w-full py-8 border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* <div className="flex items-center gap-2.5">
            <Image
              src="/favicon.svg"
              alt="Mentora"
              width={20}
              height={20}
              unoptimized
              className="size-5"
            />
            <span className="text-sm font-bold text-[#0B2239]">Mentora</span>
          </div> */}
          <p className="text-xs sm:text-sm text-slate-500">
            © 2026 Mentora Inc. Student Mentoring Management System All Rights Reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
