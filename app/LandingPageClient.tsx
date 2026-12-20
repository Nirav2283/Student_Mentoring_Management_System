"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  Landmark,
  Upload,
  UserCheck,
  Calendar,
  MessageCircle,
  Printer,
  Sparkles,
  BarChart3,
  ChevronDown,
  ImagePlus,
  Play,
  Mic,
  X,
  Check,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Menu,
} from "lucide-react";

type LangKey = "en" | "hi" | "gu";

// Replace any `src: undefined` below with your screenshot path in /public/landing/
const HERO_COLLAGE_PHOTOS: {
  main: string;
  left: { src?: string; title: string; hint: string };
  top: { src?: string; title: string; hint: string };
  right: { src?: string; title: string; hint: string };
  voiceOverlay: { src?: string; title: string; hint: string };
} = {
  main: "/landing/product-placeholder.png",
  left: {
    src: '/landing/Left Corner Photo.png',
    title: "Left Corner Photo",
    hint: "Sidebar / Departments (3:4)",
  },
  top: {
    src: undefined,
    title: "Top Corner Photo",
    hint: "Pending Tasks / Alerts (16:10)",
  },
  right: {
    src: undefined,
    title: "Right Corner Photo",
    hint: "Schedule / WhatsApp (4:3)",
  },
  voiceOverlay: {
    src: undefined,
    title: "Voice / AI Card",
    hint: "Audio Waveform Strip (16:7)",
  },
};

const WA_PREVIEW: Record<LangKey, { label: string; text: string }> = {
  en: {
    label: "English",
    text: "Your child completed today's mentoring session. We discussed interview preparation and agreed on a practice plan.",
  },
  hi: {
    label: "हिन्दी",
    text: "आपके बच्चे ने आज का मेंटरिंग सत्र पूरा कर लिया है। हमने इंटरव्यू की तैयारी पर चर्चा की और अभ्यास की योजना बनाई है।",
  },
  gu: {
    label: "ગુજરાતી",
    text: "તમારા બાળકે આજનું મેન્ટરિંગ સત્ર પૂર્ણ કર્યું છે. અમે ઇન્ટરવ્યૂની તૈયારી અંગે ચર્ચા કરી અને અભ્યાસની યોજના બનાવી છે.",
  },
};

const QUICK_FEATURES = [
  { title: "Institutes", desc: "Manage B.Tech, Diploma & degree programs", icon: Landmark, color: "bg-amber-100 text-amber-700" },
  { title: "CSV Import", desc: "Upload hundreds of students in seconds", icon: Upload, color: "bg-sky-100 text-sky-700" },
  { title: "Assignments", desc: "Bulk-pair mentors with start & end dates", icon: UserCheck, color: "bg-emerald-100 text-emerald-700" },
  { title: "Sessions", desc: "Structured mentoring logs & follow-ups", icon: Calendar, color: "bg-orange-100 text-orange-700" },
  { title: "Analytics", desc: "Yearly trends & department attendance", icon: BarChart3, color: "bg-indigo-100 text-indigo-700" },
  { title: "WhatsApp", desc: "Parent updates in EN, HI & GU", icon: MessageCircle, color: "bg-green-100 text-green-700" },
  { title: "Printouts", desc: "Signature-ready mentoring record sheets", icon: Printer, color: "bg-slate-200 text-slate-700" },
  { title: "AI Features", desc: "Voice intake & constructive tone polish", icon: Sparkles, color: "bg-yellow-100 text-amber-700" },
];

const PRICING = [
  {
    name: "Department Pilot",
    price: "₹0",
    period: "trial",
    desc: "Try Mentora with one department and faculty team.",
    items: [
      "Up to 150 students & 10 mentors",
      "Bulk CSV import & pairing",
      "AI voice check-ins & tone polish",
      "Printable mentoring sheets",
    ],
    dark: false,
  },
  {
    name: "Campus Standard",
    price: "₹14,999",
    period: "per semester",
    desc: "Everything needed across an entire college campus.",
    items: [
      "Up to 2,000 students & unlimited mentors",
      "Institutes, programs & departments",
      "Multilingual WhatsApp parent summaries",
      "Multi-year reports & analytics",
    ],
    dark: true,
  },
  {
    name: "University",
    price: "Custom",
    period: "annual",
    desc: "For multi-institute universities needing custom onboarding.",
    items: [
      "Unlimited students, mentors & institutes",
      "Dedicated CSV migration support",
      "Faculty training & priority support",
      "Dedicated database provisioning",
    ],
    dark: false,
  },
];

const FAQS = [
  {
    q: "What is Mentora?",
    a: "Mentora is a Student Mentoring Management System built for colleges and universities to handle student-mentor pairings, AI voice check-ins, session notes, parent WhatsApp updates, and printable records.",
  },
  {
    q: "How does AI pre-mentoring work?",
    a: "Students complete a short voice check-in before their session. Mentora extracts key topics, stress level, learner type, and a suggested agenda for the mentor.",
  },
  {
    q: "Can we import existing students from Excel?",
    a: "Yes. Download Mentora's CSV template, export your Excel sheet as CSV, and import hundreds of students and mentors at once without triggering email spam limits.",
  },
  {
    q: "Can separate programs like B.Tech CSE and Diploma CSE exist?",
    a: "Yes. Add each institute or program in Institutes & Programs, then create independent departments underneath each one.",
  },
  {
    q: "Can mentors send WhatsApp updates in regional languages?",
    a: "Yes. Supportive parent summaries can be generated in English, हिन्दी, or ગુજરાતી and opened directly in WhatsApp with one click.",
  },
  {
    q: "Can we try Mentora before purchasing?",
    a: "Yes. Request a demo below and we can set up a pilot trial for your department.",
  },
];

function ProductPhotoSlot({
  src,
  alt,
  placeholderTitle,
  placeholderHint,
  className = "",
}: {
  src?: string;
  alt: string;
  placeholderTitle?: string;
  placeholderHint?: string;
  className?: string;
}) {
  if (src) {
    return (
      <div
        className={`relative rounded-2xl overflow-hidden bg-white border border-[#E5E0D5] shadow-md p-2.5 sm:p-3 ${className}`}
      >
        <Image
          src={src}
          alt={alt}
          width={1280}
          height={760}
          unoptimized
          className="w-full h-auto object-contain rounded-xl"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border-2 border-dashed border-[#D5CEC0] bg-white/90 flex flex-col items-center justify-center text-center p-8 min-h-[260px] ${className}`}
    >
      <div className="size-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
        <ImagePlus className="size-6" />
      </div>
      <div className="text-sm font-bold text-[#141413]">
        {placeholderTitle || "Product Screenshot Placeholder"}
      </div>
      <p className="text-xs text-[#6B675E] mt-1 max-w-xs leading-relaxed">
        {placeholderHint || "Replace this placeholder with your real Mentora screenshot."}
      </p>
    </div>
  );
}

export default function LandingPageClient({
  stats: _stats,
}: {
  stats: {
    mentors: number;
    sessions: number;
    universities: number;
    satisfaction: number;
  };
}) {
  void _stats;

  const [mobileMenu, setMobileMenu] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [isPolished, setIsPolished] = useState(false);
  const [lang, setLang] = useState<LangKey>("en");
  const [organizeView, setOrganizeView] = useState<"institutes" | "departments">("institutes");
  const [reportView, setReportView] = useState<"reports" | "print">("reports");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoDone, setDemoDone] = useState(false);
  const [demoForm, setDemoForm] = useState({ name: "", college: "", email: "" });

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#141413] font-sans overflow-x-hidden selection:bg-amber-200 selection:text-[#141413] scroll-smooth">
      {/* ─── Clean Minimal Navbar (Evernote-style) ─── */}
      <header className="sticky top-0 z-50 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E8E3D9]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" className="shrink-0 flex items-center">
              <Image
                src="/Mentora.png"
                alt="Mentora"
                width={150}
                height={40}
                unoptimized
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#2C2B28]">
              <a href="#ai-features" className="hover:text-black transition-colors">
                AI Features
              </a>
              <a href="#features" className="hover:text-black transition-colors">
                Explore
              </a>
              <a href="#pricing" className="hover:text-black transition-colors">
                Plans
              </a>
              <a href="#faqs" className="hover:text-black transition-colors">
                FAQs
              </a>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/login"
              className="px-3.5 py-2 text-sm font-semibold text-[#141413] hover:opacity-70 transition-opacity"
            >
              Log in
            </Link>
            <a
              href="#book-demo"
              className="px-4 py-2 rounded-lg border border-[#C8C2B4] bg-white text-sm font-semibold text-[#141413] hover:bg-[#F2EFE8] transition-colors"
            >
              Book a demo
            </a>
            <Link
              href="/register"
              className="px-4 py-2 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors"
            >
              Start for free
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label="Toggle menu"
            className="md:hidden p-2 rounded-lg border border-[#D5CEC0] bg-white"
          >
            {mobileMenu ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-[#E8E3D9] bg-[#FAF8F4] px-5 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-semibold">
              <a href="#ai-features" onClick={() => setMobileMenu(false)} className="py-1.5">AI Features</a>
              <a href="#features" onClick={() => setMobileMenu(false)} className="py-1.5">Explore</a>
              <a href="#pricing" onClick={() => setMobileMenu(false)} className="py-1.5">Plans</a>
              <a href="#faqs" onClick={() => setMobileMenu(false)} className="py-1.5">FAQs</a>
            </div>
            <div className="flex gap-2.5 pt-2 border-t border-[#E8E3D9]">
              <Link href="/login" className="flex-1 text-center py-2.5 rounded-lg border border-[#C8C2B4] bg-white text-sm font-semibold">
                Log in
              </Link>
              <Link href="/register" className="flex-1 text-center py-2.5 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors">
                Start for free
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* ─── Editorial Warm Hero Card ─── */}
        <section className="px-3 sm:px-6 pt-3 sm:pt-5">
          <div className="max-w-7xl mx-auto rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] px-5 sm:px-10 pt-14 sm:pt-20 pb-0 overflow-hidden">
            <div className="max-w-3xl mx-auto text-center">
              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="text-4xl sm:text-6xl font-bold tracking-tight text-[#141413] leading-[1.08]"
              >
                Every student deserves a mentor
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="mt-5 text-base sm:text-lg text-[#4E4A42] leading-relaxed max-w-xl mx-auto"
              >
                Manage student mentoring, conduct AI voice check-ins, track
                progress, and keep parents informed—all in one place.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14 }}
                className="mt-8 flex flex-wrap items-center justify-center gap-3"
              >
                <a
                  href="#book-demo"
                  className="px-7 py-3.5 rounded-lg bg-amber-400 text-[#141413] text-sm sm:text-base font-bold hover:bg-amber-300 transition-colors shadow-sm"
                >
                  Book a free demo
                </a>
                <button
                  type="button"
                  onClick={() => setVideoOpen(true)}
                  className="px-6 py-3.5 rounded-lg border border-[#C8C2B4] bg-white text-[#141413] text-sm sm:text-base font-semibold hover:bg-[#FAF8F4] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="size-4 fill-amber-400 text-amber-500" />
                  Watch video
                </button>
              </motion.div>

              <p className="mt-4 text-xs sm:text-sm text-[#6B675E]">
                Already have an account?{" "}
                <Link href="/login" className="underline underline-offset-4 text-[#141413] font-medium hover:text-amber-700">
                  Log in
                </Link>
              </p>
            </div>

            {/* Hero Product Photo Collage (Evernote-style overlapping corner cards) */}
            <div className="relative mt-16 sm:mt-24 max-w-5xl mx-auto px-2 sm:px-10 md:px-14">
              {/* Center Main Screenshot */}
              <motion.div
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.18 }}
                className="relative z-10 max-w-4xl mx-auto rounded-t-2xl border border-b-0 border-[#DCD6C8] bg-white p-2 pb-0 shadow-[0_-10px_40px_rgba(20,20,19,0.08)]"
              >
                <ProductPhotoSlot
                  src={HERO_COLLAGE_PHOTOS.main}
                  alt="Mentora Dashboard Overview"
                  className="rounded-b-none border-b-0 shadow-none"
                />
              </motion.div>

              {/* Floating Top-Center Card */}
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: [-4, 4, -4] }}
                transition={{
                  opacity: { duration: 0.5, delay: 0.3 },
                  y: { duration: 5.5, repeat: Infinity, ease: "easeInOut" },
                }}
                className="hidden md:block absolute -top-14 left-1/2 -translate-x-12 z-20 w-60 lg:w-64 rounded-2xl bg-white p-1.5 border border-[#E5E0D5] shadow-[0_20px_50px_rgba(20,20,19,0.14)]"
              >
                {HERO_COLLAGE_PHOTOS.top.src ? (
                  <div className="rounded-xl overflow-hidden bg-[#FAF8F4]">
                    <Image
                      src={HERO_COLLAGE_PHOTOS.top.src}
                      alt={HERO_COLLAGE_PHOTOS.top.title}
                      width={520}
                      height={320}
                      unoptimized
                      className="w-full h-auto object-cover"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D5CEC0] bg-[#FAF8F4] px-4 py-6 flex flex-col items-center text-center">
                    <ImagePlus className="size-5 text-amber-600 mb-1.5" />
                    <span className="text-[11px] font-bold text-[#141413]">
                      {HERO_COLLAGE_PHOTOS.top.title}
                    </span>
                    <span className="text-[10px] text-[#6B675E] mt-0.5">
                      {HERO_COLLAGE_PHOTOS.top.hint}
                    </span>
                  </div>
                )}
              </motion.div>

              {/* Floating Left Edge Card */}
              <motion.div
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0, y: [0, -6, 0] }}
                transition={{
                  opacity: { duration: 0.5, delay: 0.35 },
                  x: { duration: 0.5, delay: 0.35 },
                  y: { duration: 6.2, repeat: Infinity, ease: "easeInOut" },
                }}
                className="hidden md:block absolute top-16 lg:top-24 -left-2 lg:-left-6 z-20 w-44 lg:w-52 rounded-2xl bg-white p-1.5 border border-[#E5E0D5] shadow-[0_20px_50px_rgba(20,20,19,0.14)]"
              >
                {HERO_COLLAGE_PHOTOS.left.src ? (
                  <div className="rounded-xl overflow-hidden bg-[#FAF8F4]">
                    <Image
                      src={HERO_COLLAGE_PHOTOS.left.src}
                      alt={HERO_COLLAGE_PHOTOS.left.title}
                      width={420}
                      height={540}
                      unoptimized
                      className="w-full h-auto object-cover"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D5CEC0] bg-[#FAF8F4] px-3 py-10 flex flex-col items-center text-center">
                    <ImagePlus className="size-5 text-amber-600 mb-1.5" />
                    <span className="text-[11px] font-bold text-[#141413]">
                      {HERO_COLLAGE_PHOTOS.left.title}
                    </span>
                    <span className="text-[10px] text-[#6B675E] mt-0.5">
                      {HERO_COLLAGE_PHOTOS.left.hint}
                    </span>
                  </div>
                )}
              </motion.div>

              {/* Floating Right Edge Card */}
              <motion.div
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0, y: [0, 6, 0] }}
                transition={{
                  opacity: { duration: 0.5, delay: 0.4 },
                  x: { duration: 0.5, delay: 0.4 },
                  y: { duration: 6.6, repeat: Infinity, ease: "easeInOut" },
                }}
                className="hidden md:block absolute top-24 lg:top-32 -right-2 lg:-right-6 z-20 w-52 lg:w-60 rounded-2xl bg-white p-1.5 border border-[#E5E0D5] shadow-[0_20px_50px_rgba(20,20,19,0.14)]"
              >
                {HERO_COLLAGE_PHOTOS.right.src ? (
                  <div className="rounded-xl overflow-hidden bg-[#FAF8F4]">
                    <Image
                      src={HERO_COLLAGE_PHOTOS.right.src}
                      alt={HERO_COLLAGE_PHOTOS.right.title}
                      width={480}
                      height={360}
                      unoptimized
                      className="w-full h-auto object-cover"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#D5CEC0] bg-[#FAF8F4] px-4 py-9 flex flex-col items-center text-center">
                    <ImagePlus className="size-5 text-amber-600 mb-1.5" />
                    <span className="text-[11px] font-bold text-[#141413]">
                      {HERO_COLLAGE_PHOTOS.right.title}
                    </span>
                    <span className="text-[10px] text-[#6B675E] mt-0.5">
                      {HERO_COLLAGE_PHOTOS.right.hint}
                    </span>
                  </div>
                )}
              </motion.div>

              {/* Floating Bottom-Right Animated Voice Waveform Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: [0, -4, 0] }}
                transition={{
                  opacity: { duration: 0.5, delay: 0.45 },
                  y: { duration: 5.2, repeat: Infinity, ease: "easeInOut" },
                }}
                className="hidden lg:block absolute bottom-10 right-24 z-30 w-72 rounded-2xl bg-white p-3 border border-[#E5E0D5] shadow-[0_18px_45px_rgba(20,20,19,0.16)]"
              >
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="size-7 rounded-full bg-amber-400 text-[#141413] flex items-center justify-center shrink-0">
                      <Mic className="size-3.5" />
                    </div>
                    <div className="text-left leading-tight">
                      <div className="text-[11px] font-bold text-[#141413]">
                        AI Voice Check-in
                      </div>
                      <div className="text-[10px] text-[#6B675E]">
                        Transcribing live...
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </span>
                </div>

                {/* Animated Audio Waveform Bars */}
                <div className="flex items-center gap-1 h-8 px-2.5 rounded-xl bg-[#FAF8F4] border border-[#E8E3D9]">
                  {[0.35, 0.7, 0.5, 0.95, 0.4, 0.85, 0.6, 1, 0.45, 0.75, 0.55, 0.9, 0.35, 0.8, 0.5, 0.7, 0.4].map(
                    (peak, idx) => (
                      <motion.span
                        key={idx}
                        animate={{
                          height: ["20%", `${Math.round(peak * 90)}%`, "25%"],
                        }}
                        transition={{
                          duration: 0.85 + (idx % 3) * 0.18,
                          repeat: Infinity,
                          delay: idx * 0.05,
                          ease: "easeInOut",
                        }}
                        className="flex-1 rounded-full bg-amber-400"
                      />
                    )
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ─── 8-Card Minimal Feature Row (Evernote-style) ─── */}
        <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141413] leading-tight">
              Make the most of your mentoring—and your time
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#5C5850]">
              Organize every institute, department, session, and follow-up in one calm workspace.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
            {QUICK_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                  className="rounded-2xl bg-white border border-[#E8E3D9] p-4 flex flex-col justify-between hover:shadow-sm transition-shadow"
                >
                  <div className={`size-9 rounded-lg flex items-center justify-center mb-5 ${feat.color}`}>
                    <Icon className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#141413]">{feat.title}</h3>
                    <p className="mt-1 text-[11px] text-[#6B675E] leading-snug">{feat.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ─── Dark Supercharged Banner (Evernote-style) ─── */}
        <section className="relative bg-[#111111] text-white py-16 sm:py-22 px-5 sm:px-8 overflow-hidden">
          <div className="pointer-events-none absolute -left-24 top-0 h-full w-80 bg-gradient-to-br from-amber-400/45 via-yellow-300/20 to-transparent blur-3xl" />
          <div className="pointer-events-none absolute -right-24 bottom-0 h-full w-80 bg-gradient-to-tl from-amber-300/35 via-orange-300/15 to-transparent blur-3xl" />

          <div className="relative z-10 max-w-2xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Your mentoring, supercharged
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-300">
              Mentora brings AI voice check-ins, constructive tone polish, and live analytics to everyday faculty mentoring.
            </p>
            <a
              href="#ai-features"
              className="mt-6 inline-flex items-center justify-center px-6 py-2.5 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors"
            >
              Discover more
            </a>
          </div>
        </section>

        {/* ─── Alternating Product Photo Showcase Cards ─── */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-10">
          {/* Card 1: Organize (Photo Left / Text Right) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={organizeView}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  <ProductPhotoSlot
                    alt={
                      organizeView === "institutes"
                        ? "Institutes and Programs screen"
                        : "Departments screen"
                    }
                    src={
                      organizeView === "institutes"
                        ? "/landing/Institutes.png"
                        : "/landing/Departments.png"
                    }
                  />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-block rounded-full bg-amber-200/80 text-[#141413] px-3 py-1 text-xs font-bold">
                Organize
              </span>
              <h3 className="text-3xl font-bold tracking-tight text-[#141413] leading-tight">
                Bring order to every department
              </h3>
              <p className="text-sm sm:text-base text-[#4E4A42] leading-relaxed">
                Configure multiple institutes, degrees, and departments under one campus.
              </p>

              {/* Toggle between Institutes & Departments full-size previews */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="inline-flex rounded-xl bg-[#EAE5DA] p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setOrganizeView("institutes")}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      organizeView === "institutes"
                        ? "bg-amber-400 text-[#141413] shadow-xs"
                        : "text-[#4E4A42] hover:text-[#141413]"
                    }`}
                  >
                    Institutes
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrganizeView("departments")}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      organizeView === "departments"
                        ? "bg-amber-400 text-[#141413] shadow-xs"
                        : "text-[#4E4A42] hover:text-[#141413]"
                    }`}
                  >
                    Departments
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  href="/register"
                  className="inline-flex items-center px-5 py-2.5 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors"
                >
                  Try it for free
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Card 2: AI Voice (Text Left / Photo Right) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-5 order-2 lg:order-1 space-y-4">
              <span className="inline-block rounded-full bg-sky-100 text-sky-900 px-3 py-1 text-xs font-bold">
                AI Voice
              </span>
              <h3 className="text-3xl font-bold tracking-tight text-[#141413] leading-tight">
                Know what matters before you meet
              </h3>
              <p className="text-sm sm:text-base text-[#4E4A42] leading-relaxed">
                Students complete a quick AI voice check-in beforehand so mentors walk in with clear topics, stress signals, and a suggested agenda.
              </p>
              <a
                href="#ai-features"
                className="inline-flex items-center px-5 py-2.5 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors"
              >
                See AI in action
              </a>
            </div>
            <div className="lg:col-span-7 order-1 lg:order-2">
              <ProductPhotoSlot
                src="/landing/MentoraAI.png"
                alt="Mentora AI Voice Pre-Mentoring"
              />
            </div>
          </motion.div>
        </section>

        {/* ─── Centered Warm AI Strip (Evernote "Want to give AI a try?") ─── */}
        <section id="ai-features" className="bg-[#F2EFE8] border-y border-[#E6E1D6] py-16 sm:py-20 px-5 sm:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
              Want to give AI a try?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#5C5850]">
              Click below to see how Mentora turns rough mentor shorthand into supportive, student-friendly feedback.
            </p>

            <div className="mt-8 rounded-2xl bg-white border border-[#E5E0D5] p-6 sm:p-8 shadow-sm text-left space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6B675E]">
                  Student-visible feedback
                </span>
                {isPolished && (
                  <button
                    type="button"
                    onClick={() => setIsPolished(false)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B675E] hover:text-[#141413] cursor-pointer"
                  >
                    <RotateCcw className="size-3.5" /> Reset
                  </button>
                )}
              </div>

              <div
                className={`rounded-xl p-4 text-sm sm:text-base leading-relaxed border ${isPolished
                  ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                  : "bg-[#FAF8F4] border-[#E5E0D5] text-[#2C2B28]"
                  }`}
              >
                {isPolished
                  ? "Practise a one-minute introduction using your final-year project. We'll review your progress together during Friday's mock interview."
                  : "Student lacks confidence during interviews."}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsPolished(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  <Sparkles className="size-4 text-[#141413]" />
                  Make Constructive
                </button>
                <span className="text-xs text-[#6B675E]">
                  Internal StaffOpinion stays strictly private.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Alternating Card 3 (WhatsApp) & Card 4 (Printable Records) ─── */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-10">
          {/* WhatsApp Multilingual */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-2xl bg-white border border-[#E5E0D5] p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(WA_PREVIEW) as LangKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLang(key)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${lang === key
                        ? "bg-amber-400 text-[#141413] border-amber-400"
                        : "bg-[#FAF8F4] text-[#4E4A42] border-[#D5CEC0] hover:bg-[#EAE5DA]"
                        }`}
                    >
                      {WA_PREVIEW[key].label}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl bg-[#ECFDF5] border border-emerald-200 p-4 text-sm text-[#064E3B] leading-relaxed">
                  {WA_PREVIEW[lang].text}
                </div>
                <div className="text-[11px] font-medium text-[#6B675E] flex items-center gap-1.5">
                  <MessageCircle className="size-3.5 text-emerald-600" />
                  Pre-filled in WhatsApp with parent phone number
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-block rounded-full bg-emerald-100 text-emerald-900 px-3 py-1 text-xs font-bold">
                Parents
              </span>
              <h3 className="text-3xl font-bold tracking-tight text-[#141413] leading-tight">
                Speak the language every parent understands
              </h3>
              <p className="text-sm sm:text-base text-[#4E4A42] leading-relaxed">
                Send supportive post-session summaries in English, हिन्दी, or ગુજરાતી with one click—no paid messaging APIs needed.
              </p>
            </div>
          </motion.div>

          {/* Printable Records Placeholder */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-5 order-2 lg:order-1 space-y-4">
              <span className="inline-block rounded-full bg-amber-200/80 text-[#141413] px-3 py-1 text-xs font-bold">
                Reports
              </span>
              <h3 className="text-3xl font-bold tracking-tight text-[#141413] leading-tight">
                Track attendance &amp; print records in one click
              </h3>
              <p className="text-sm sm:text-base text-[#4E4A42] leading-relaxed">
                Compare mentoring activity across years and print clean signature-ready student records whenever your college needs them.
              </p>

              {/* Clean toggle to switch full-size between Analytics & Printable Dossier */}
              <div className="inline-flex rounded-xl bg-[#EAE5DA] p-1 gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => setReportView("reports")}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    reportView === "reports"
                      ? "bg-amber-400 text-[#141413] shadow-xs"
                      : "text-[#4E4A42] hover:text-[#141413]"
                  }`}
                >
                  Analytics Chart
                </button>
                <button
                  type="button"
                  onClick={() => setReportView("print")}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    reportView === "print"
                      ? "bg-amber-400 text-[#141413] shadow-xs"
                      : "text-[#4E4A42] hover:text-[#141413]"
                  }`}
                >
                  Printable Record
                </button>
              </div>
            </div>
            <div className="lg:col-span-7 order-1 lg:order-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={reportView}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  <ProductPhotoSlot
                    alt={
                      reportView === "reports"
                        ? "Reports and Analytics screen"
                        : "Printable Mentoring Record Dossier"
                    }
                    src={
                      reportView === "reports"
                        ? "/landing/Reports.png"
                        : "/landing/Print.png"
                    }
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </section>

        {/* ─── Before vs After Comparison ("What This Means for Your Entire Campus") ─── */}
        <section className="bg-[#081A2C] py-16 sm:py-24 px-5 sm:px-8 text-white">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                What This Means for Your Entire Campus
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-300">
                Mentora replaces fragmented spreadsheets with an AI-powered unified mentoring core.
              </p>
            </div>

            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-6 lg:gap-4">
              {/* Before Mentora */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45 }}
                className="flex-1"
              >
                <div className="flex items-center gap-3 mb-4 px-1">
                  <span className="size-9 rounded-xl bg-rose-100 text-rose-500 flex items-center justify-center shrink-0">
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

                <div className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-3.5 sm:p-4 space-y-3">
                  {[
                    "Manual attendance logs across disconnected sheets",
                    "No visibility into student stress before sessions",
                    "Ad-hoc meeting prep with missing student history",
                    "Mentor caseloads & unassigned students tracked late",
                    "Reactive intervention only after issues escalate",
                  ].map((item) => (
                    <div
                      key={item}
                      className="rounded-xl bg-white text-[#0B2239] px-4 py-3.5 text-xs sm:text-sm font-medium flex items-center gap-3 shadow-sm"
                    >
                      <X className="size-4 text-rose-500 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Center Arrow */}
              <div className="flex justify-center lg:px-1 shrink-0">
                <div className="size-10 rounded-full bg-white text-[#0B2239] flex items-center justify-center shadow-lg rotate-90 lg:rotate-0">
                  <ArrowRight className="size-4 stroke-[2.5]" />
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
                  <span className="size-9 rounded-xl bg-white text-[#0B2239] flex items-center justify-center shrink-0">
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

                <div className="rounded-2xl border border-sky-400/50 bg-sky-500/5 p-3.5 sm:p-4 space-y-3">
                  {[
                    "AI Voice pre-mentoring check-ins",
                    "Early LOW / MEDIUM / HIGH stress triage alerts",
                    "Auto-generated mentor agendas before every session",
                    "AI Admin for instant stats & mentor pairing",
                    "Proactive student support backed by live analytics",
                  ].map((item) => (
                    <div
                      key={item}
                      className="rounded-xl bg-white text-[#0B2239] px-4 py-3.5 text-xs sm:text-sm font-medium flex items-center gap-3 shadow-sm"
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

        {/* ─── Simple Pricing ─── */}
        <section id="pricing" className="max-w-6xl mx-auto px-5 sm:px-8 pt-20 pb-20 sm:pt-24 sm:pb-24">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141413]">
              Simple plans for every campus
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PRICING.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-3xl p-7 border flex flex-col justify-between ${plan.dark
                  ? "bg-[#141413] text-white border-[#141413]"
                  : "bg-white text-[#141413] border-[#E5E0D5]"
                  }`}
              >
                <div>
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold">{plan.price}</span>
                    <span className={`text-xs ${plan.dark ? "text-neutral-400" : "text-[#6B675E]"}`}>
                      / {plan.period}
                    </span>
                  </div>
                  <p className={`mt-2.5 text-sm ${plan.dark ? "text-neutral-300" : "text-[#5C5850]"}`}>
                    {plan.desc}
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className={`size-4 mt-0.5 shrink-0 ${plan.dark ? "text-amber-400" : "text-emerald-600"}`} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <a
                  href="#book-demo"
                  className="mt-8 block text-center py-2.5 rounded-lg text-sm font-bold transition-colors bg-amber-400 text-[#141413] hover:bg-amber-300"
                >
                  Book a demo
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* ─── Compact FAQs ─── */}
        <section id="faqs" className="max-w-3xl mx-auto px-5 sm:px-8 pb-20 sm:pb-24">
          <h2 className="text-3xl font-bold tracking-tight text-center text-[#141413] mb-8">
            Frequently asked questions
          </h2>
          <div className="space-y-2.5">
            {FAQS.map((item, i) => {
              const open = openFaq === i;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-white border border-[#E5E0D5] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-semibold text-[#141413] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`size-4 shrink-0 text-[#6B675E] transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 text-sm text-[#5C5850] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── Book a Demo Form ─── */}
        <section id="book-demo" className="max-w-3xl mx-auto px-5 sm:px-8 pb-20 sm:pb-24">
          <div className="rounded-3xl bg-[#F2EFE8] border border-[#E6E1D6] p-7 sm:p-10">
            <div className="text-center mb-6">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#141413]">
                Book a free demo
              </h2>
              <p className="mt-2 text-sm text-[#5C5850]">
                Tell us about your campus and we&apos;ll schedule a short walkthrough.
              </p>
            </div>

            {demoDone ? (
              <div className="rounded-2xl bg-white border border-emerald-200 p-6 text-center space-y-1.5">
                <CheckCircle2 className="size-7 text-emerald-600 mx-auto" />
                <div className="font-bold text-[#141413]">Request received</div>
                <p className="text-xs sm:text-sm text-[#5C5850]">
                  We&apos;ll reach out to <strong>{demoForm.email}</strong> shortly.
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDemoDone(true);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
              >
                <input
                  required
                  type="text"
                  placeholder="Your name *"
                  value={demoForm.name}
                  onChange={(e) => setDemoForm({ ...demoForm, name: e.target.value })}
                  className="rounded-lg border border-[#D5CEC0] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <input
                  required
                  type="text"
                  placeholder="College / University *"
                  value={demoForm.college}
                  onChange={(e) => setDemoForm({ ...demoForm, college: e.target.value })}
                  className="rounded-lg border border-[#D5CEC0] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <input
                  required
                  type="email"
                  placeholder="Official email *"
                  value={demoForm.email}
                  onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                  className="sm:col-span-2 rounded-lg border border-[#D5CEC0] bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-3 rounded-lg bg-amber-400 text-[#141413] text-sm font-bold hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  Schedule demo
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* ─── Clean Minimal Footer (Evernote-style) ─── */}
      <footer className="border-t border-[#E6E1D6] bg-[#FAF8F4] py-14 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between pb-10 border-b border-[#E6E1D6]">
            <Image
              src="/Mentora.png"
              alt="Mentora"
              width={140}
              height={36}
              unoptimized
              className="h-8 w-auto object-contain"
            />
            <span className="text-xs text-[#6B675E]">Built for modern campuses</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 py-10 text-sm">
            {[
              {
                title: "Solutions",
                links: [
                  { label: "Colleges", href: "#features" },
                  { label: "Universities", href: "#features" },
                  { label: "Departments", href: "#features" },
                  { label: "Compare plans", href: "#pricing" },
                ],
              },
              {
                title: "Explore",
                links: [
                  { label: "AI features", href: "#ai-features" },
                  { label: "Bulk CSV import", href: "#features" },
                  { label: "Parent WhatsApp", href: "#features" },
                  { label: "Printable records", href: "#features" },
                ],
              },
              {
                title: "Resources",
                links: [
                  { label: "FAQs", href: "#faqs" },
                  { label: "Book a demo", href: "#book-demo" },
                  { label: "Watch video", href: "#" },
                ],
              },
              {
                title: "Get Started",
                links: [
                  { label: "Sign up for free", href: "/register" },
                  { label: "Log in", href: "/login" },
                  { label: "Book a demo", href: "#book-demo" },
                ],
              },
            ].map((col) => (
              <div key={col.title} className="space-y-3">
                <div className="font-bold text-[#141413]">{col.title}</div>
                <ul className="space-y-2 text-[#5C5850]">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className="hover:text-[#141413] transition-colors">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#6B675E]">
            © 2026 Mentora — Student Mentoring Management System. All Rights Reserved.
          </p>
        </div>
      </footer>

      {/* Video Modal Placeholder */}
      <AnimatePresence>
        {videoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVideoOpen(false)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-2xl bg-[#141413] border border-white/15 overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 text-white text-sm font-semibold">
                <span>Mentora Product Video</span>
                <button
                  type="button"
                  onClick={() => setVideoOpen(false)}
                  aria-label="Close video"
                  className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
              <div className="aspect-video bg-neutral-950 flex flex-col items-center justify-center text-center p-6">
                <video controls src="/mentora-demo.mp4" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
