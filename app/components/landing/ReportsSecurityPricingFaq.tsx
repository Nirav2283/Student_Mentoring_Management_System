"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  FileText,
  Printer,
  ShieldCheck,
  Lock,
  Database,
  KeyRound,
  EyeOff,
  Check,
  ChevronDown,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Star,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";

type ReportTab = "dossier" | "attendance" | "history" | "department";

const REPORT_PREVIEWS: Record<
  ReportTab,
  {
    tabLabel: string;
    docTitle: string;
    subtitle: string;
    rows: { col1: string; col2: string; col3: string }[];
    headers: [string, string, string];
    footerNote: string;
  }
> = {
  dossier: {
    tabLabel: "Student Mentoring Dossier",
    docTitle: "Official Student Mentoring Dossier (NAAC / NBA)",
    subtitle: "Student: Aarav Patel (23010101588) • Mentor: Prof. Kavita Mehta • DIET - CSE",
    headers: ["Date & Agenda", "Issues Discussed & Guidance", "Attendance / Next Date"],
    rows: [
      {
        col1: "14 Dec 2026 • Mid-Sem Review",
        col2: "Reviewed DBMS lab progress; planned mock interview prep.",
        col3: "PRESENT • Next: 24 Dec",
      },
      {
        col1: "02 Nov 2026 • Attendance Check-in",
        col2: "Discussed project milestones & weekly study schedule.",
        col3: "PRESENT • Next: 14 Dec",
      },
    ],
    footerNote: "Includes Student, Mentor & HOD signature blocks • Private StaffOpinion excluded",
  },
  attendance: {
    tabLabel: "Attendance Summary",
    docTitle: "Semester Mentoring Attendance Summary",
    subtitle: "Darshan Institute of Engineering & Technology • All Semesters",
    headers: ["Department", "Sessions Conducted", "Attendance Rate"],
    rows: [
      { col1: "B.Tech CSE (DIET)", col2: "248 sessions", col3: "95.2% Present" },
      { col1: "Diploma CSE (DIET-DIP)", col2: "184 sessions", col3: "91.8% Present" },
    ],
    footerNote: "Aggregated in real time from Mentor session logs",
  },
  history: {
    tabLabel: "Session History",
    docTitle: "Mentoring Session History Log",
    subtitle: "Chronological verified record for IQAC & Academic Audits",
    headers: ["Session Date", "Stress & Learner Profile", "Action Plan"],
    rows: [
      { col1: "14 Dec 2026", col2: "Stress: LOW • Learner: FAST", col3: "Final-year project pitch practice" },
      { col1: "18 Oct 2026", col2: "Stress: MEDIUM • Learner: AVERAGE", col3: "Extra OS lab hours assigned" },
    ],
    footerNote: "Exportable via browser Print / Save as PDF",
  },
  department: {
    tabLabel: "Department Audit Report",
    docTitle: "1-Page HOD Department Audit Summary",
    subtitle: "Prepared for Department Review & IQAC Accreditation Meetings",
    headers: ["Metric", "Count / Rate", "Status"],
    rows: [
      { col1: "Active Mentored Students", col2: "420 students", col3: "100% Paired" },
      { col1: "High-Stress Cases Flagged", col2: "6 students", col3: "Counselled" },
    ],
    footerNote: "Ink-friendly @media print layout • Zero paid PDF APIs required",
  },
};

const SECURITY_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Role-Based Permissions",
    desc: "Strict server-side access checks separate Administrator, Mentor, and Student routes and APIs.",
  },
  {
    icon: Database,
    title: "College-Level Data Isolation",
    desc: "Every query is scoped by CollegeID so one institution can never view or modify another's records.",
  },
  {
    icon: KeyRound,
    title: "Verified Authentication Methods",
    desc: "Supports Google OAuth verification, single-use 6-digit Email OTPs (5-min expiry), and hashed passwords.",
  },
  {
    icon: EyeOff,
    title: "Confidential Mentor Remarks",
    desc: "Internal StaffOpinion notes stay strictly private to faculty and are never exposed to students or parents.",
  },
  {
    icon: Lock,
    title: "Signed Media & Controlled Storage",
    desc: "Profile photos are compressed to WebP and stored in private Supabase Storage accessed via short-lived signed URLs.",
  },
  {
    icon: FileText,
    title: "Export & Record Lifecycle",
    desc: "Institutions can print mentoring dossiers anytime and deactivate or remove records from admin controls.",
  },
];

const PRICING_PLANS = [
  {
    name: "Department Pilot",
    price: "₹0",
    period: "Pilot Trial",
    desc: "Ideal for a single department evaluating Mentora with faculty and students.",
    features: [
      "Up to 150 students & 10 mentors",
      "Bulk CSV import & mentor assignment",
      "AI Voice pre-mentoring & tone polish",
      "Printable NAAC/NBA mentoring dossiers",
    ],
    highlighted: false,
    cta: "Start Pilot Demo",
  },
  {
    name: "Campus Standard",
    price: "₹14,999",
    period: "per semester",
    desc: "Complete mentoring platform for colleges across all departments.",
    features: [
      "Up to 2,000 students & unlimited mentors",
      "Institutes, Programs & Department structure",
      "Multilingual WhatsApp parent summaries",
      "Multi-year Recharts analytics & HOD audits",
    ],
    highlighted: true,
    cta: "Book a Demo",
  },
  {
    name: "University Enterprise",
    price: "Custom",
    period: "annual plan",
    desc: "Tailored for multi-institute universities with dedicated onboarding.",
    features: [
      "Unlimited students, mentors & institutes",
      "Dedicated onboarding & CSV migration support",
      "Custom domain & priority faculty training",
      "Dedicated database & storage provisioning",
    ],
    highlighted: false,
    cta: "Contact Sales",
  },
];

const FAQS = [
  {
    q: "What is Mentora?",
    a: "Mentora is a Student Mentoring Management System built for colleges and universities to manage student-mentor pairings, AI voice pre-mentoring check-ins, session documentation, parent WhatsApp outreach, and NAAC/NBA audit reports.",
  },
  {
    q: "How does AI-powered pre-mentoring work?",
    a: "Before a scheduled session, students complete a brief AI voice check-in. Mentora transcribes the conversation and automatically extracts stress level (LOW/MEDIUM/HIGH), learner type, key topics, and a suggested agenda for the mentor.",
  },
  {
    q: "Can we import existing student records from Excel?",
    a: "Yes. Download Mentora's predefined CSV template, export your student or mentor list from Excel as CSV, and upload hundreds of records at once without triggering email spam limits.",
  },
  {
    q: "Can we use Mentora alongside our existing ERP?",
    a: "Yes. Mentora works independently as a dedicated mentoring layer—you can import student enrollments via CSV and export printable PDF mentoring records whenever needed for audits.",
  },
  {
    q: "Can individual departments or institutes use Mentora?",
    a: "Yes. You can start with a single department or configure multiple Institutes & Programs (such as DIET - B.Tech, DIET-DIP - Diploma, DICA - BCA, DIM - MBA) within one university.",
  },
  {
    q: "How is student information protected?",
    a: "All routes enforce role-based authentication and strict CollegeID scoping in PostgreSQL, ensuring students, mentors, and admins only access authorized data within their own institution.",
  },
  {
    q: "Who can access confidential mentoring remarks?",
    a: "Internal StaffOpinion remarks are visible only to authorized faculty/admins and are automatically excluded from student portals, parent WhatsApp summaries, and student-facing printouts.",
  },
  {
    q: "Can mentors communicate with parents in regional languages?",
    a: "Yes. Mentors can generate and send supportive WhatsApp session summaries in English, हिन्दी, or ગુજરાતી with one click using the stored parent mobile number.",
  },
  {
    q: "Can we export mentoring records as PDFs?",
    a: "Yes. Mentora includes clean, ink-friendly print layouts for individual student mentoring dossiers (with Student, Mentor, and HOD signature blocks) and department audit summaries.",
  },
  {
    q: "Can we try Mentora before purchasing?",
    a: "Yes. You can explore the interactive Product Tour above or request a guided pilot demo for your department using the Book a Demo form.",
  },
  {
    q: "How are AI voice sessions charged?",
    a: "AI voice check-ins, tone polish, and admin assistant features are bundled within institutional plans based on campus size—no separate per-student setup fees.",
  },
  {
    q: "What support and training are available?",
    a: "We provide guided CSV onboarding, faculty walkthrough sessions for mentors and HODs, and direct support during your semester rollout.",
  },
];

export function ReportsSecurityPricingFaq() {
  const [reportTab, setReportTab] = useState<ReportTab>("dossier");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoForm, setDemoForm] = useState({
    name: "",
    institution: "",
    email: "",
    students: "500 - 2,000",
  });

  const activeReport = REPORT_PREVIEWS[reportTab];

  return (
    <>
      {/* ─── Reports & Documentation Previews ─── */}
      <section
        id="reports"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-white border-b border-slate-100"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              <Printer className="size-3.5" /> Audit-Ready Documentation
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              From mentoring sessions to structured records.
            </h2>
            <p className="mt-3 text-slate-600 text-sm sm:text-base">
              Built for HoDs, mentoring coordinators, and IQAC / NAAC / NBA documentation teams.
            </p>
          </div>

          <div className="mt-10 flex flex-wrap justify-center gap-2">
            {(Object.keys(REPORT_PREVIEWS) as ReportTab[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setReportTab(key)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  reportTab === key
                    ? "bg-[#0B2239] text-white border-[#0B2239]"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                {REPORT_PREVIEWS[key].tabLabel}
              </button>
            ))}
          </div>

          <div className="mt-8 max-w-4xl mx-auto rounded-3xl border border-slate-200 bg-slate-50 p-5 sm:p-8 shadow-md">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-600">
                    Print / PDF Preview
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#0B2239] mt-0.5">
                    {activeReport.docTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{activeReport.subtitle}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0B2239] self-start">
                  <Printer className="size-3.5" /> NAAC / NBA Format
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      {activeReport.headers.map((h) => (
                        <th key={h} className="py-2.5 pr-4 font-bold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeReport.rows.map((r) => (
                      <tr key={r.col1}>
                        <td className="py-3 pr-4 font-bold text-[#0B2239]">{r.col1}</td>
                        <td className="py-3 pr-4 text-slate-600">{r.col2}</td>
                        <td className="py-3 font-semibold text-emerald-700">{r.col3}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{activeReport.footerNote}</span>
                <span className="font-semibold text-[#0B2239]">
                  Student • Mentor • HOD Signatures
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Security & Privacy Section ─── */}
      <section
        id="security"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F7F9FC] border-b border-slate-200/70"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              <ShieldCheck className="size-3.5" /> Security &amp; Privacy
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Your institution&apos;s data deserves protection.
            </h2>
            <p className="mt-3 text-slate-600 text-sm sm:text-base">
              Practical safeguards built directly into Mentora&apos;s database, authentication, and role architecture.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SECURITY_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="size-10 rounded-xl bg-amber-100 text-[#0B2239] flex items-center justify-center mb-4">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-[#0B2239]">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Static Pricing Section ─── */}
      <section
        id="pricing"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-white border-b border-slate-100"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-block rounded-full bg-amber-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              Simple Campus Pricing
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Transparent plans for every institution size.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-3xl p-7 flex flex-col justify-between border ${
                  plan.highlighted
                    ? "bg-[#0B2239] text-white border-[#0B2239] shadow-2xl"
                    : "bg-white text-[#0B2239] border-slate-200 shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="rounded-full bg-amber-400 text-[#0B2239] px-3 py-0.5 text-[11px] font-black uppercase">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-black">{plan.price}</span>
                    <span
                      className={`text-xs font-semibold ${
                        plan.highlighted ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      / {plan.period}
                    </span>
                  </div>
                  <p
                    className={`mt-3 text-sm leading-relaxed ${
                      plan.highlighted ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {plan.desc}
                  </p>

                  <ul className="mt-6 space-y-3 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check
                          className={`size-4 shrink-0 mt-0.5 ${
                            plan.highlighted ? "text-amber-400" : "text-emerald-600"
                          }`}
                        />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a href="#book-demo" className="mt-8 block">
                  <Button
                    className={`w-full h-11 rounded-full font-bold ${
                      plan.highlighted
                        ? "bg-amber-400 text-[#0B2239] hover:bg-amber-300"
                        : "bg-[#0B2239] text-white hover:bg-[#143557]"
                    }`}
                  >
                    {plan.cta}
                  </Button>
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FAQs Section ─── */}
      <section
        id="faqs"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F7F9FC] border-b border-slate-200/70"
      >
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block rounded-full bg-slate-200/80 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              FAQs
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm sm:text-base text-[#0B2239] hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Book a Demo Form ─── */}
      <section
        id="book-demo"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-white border-b border-slate-100"
      >
        <div className="max-w-3xl mx-auto rounded-3xl border border-slate-200 bg-[#F7F9FC] p-6 sm:p-10 shadow-sm">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2239]">
              Schedule a live campus walkthrough
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              See how Mentora fits your university&apos;s institutes, departments, and mentoring workflow.
            </p>
          </div>

          {demoSubmitted ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center space-y-2">
              <CheckCircle2 className="size-8 text-emerald-600 mx-auto" />
              <div className="text-lg font-extrabold text-[#0B2239]">
                Demo request received
              </div>
              <p className="text-sm text-slate-600">
                Thank you, {demoForm.name || "there"}! Our team will reach out to{" "}
                <strong>{demoForm.email}</strong> shortly to schedule your walkthrough for{" "}
                <strong>{demoForm.institution}</strong>.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setDemoSubmitted(true);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <input
                required
                type="text"
                placeholder="Your Full Name *"
                value={demoForm.name}
                onChange={(e) => setDemoForm({ ...demoForm, name: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <input
                required
                type="text"
                placeholder="College / University Name *"
                value={demoForm.institution}
                onChange={(e) => setDemoForm({ ...demoForm, institution: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <input
                required
                type="email"
                placeholder="Official Email Address *"
                value={demoForm.email}
                onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <select
                value={demoForm.students}
                onChange={(e) => setDemoForm({ ...demoForm, students: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="Under 500">Under 500 students</option>
                <option value="500 - 2,000">500 – 2,000 students</option>
                <option value="2,000 - 10,000">2,000 – 10,000 students</option>
                <option value="10,000+">10,000+ students</option>
              </select>
              <div className="sm:col-span-2 pt-2">
                <Button
                  type="submit"
                  className="w-full h-12 rounded-full bg-amber-400 text-[#0B2239] hover:bg-amber-300 font-bold text-sm sm:text-base gap-2"
                >
                  Schedule Free Demo <ArrowRight className="size-4" />
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* ─── Premium Dark Navy Closing CTA ─── */}
      <section className="relative bg-[#0B2239] py-20 px-4 sm:px-8 text-center text-white overflow-hidden">
        {/* Subtle animated yellow stars */}
        {[
          "top-10 left-[12%]",
          "top-16 right-[16%]",
          "bottom-12 left-[22%]",
          "bottom-16 right-[12%]",
        ].map((pos, i) => (
          <motion.div
            key={pos}
            animate={{ opacity: [0.35, 1, 0.35], scale: [0.9, 1.15, 0.9] }}
            transition={{ duration: 3 + i * 0.6, repeat: Infinity }}
            className={`hidden sm:block absolute ${pos} text-amber-400 pointer-events-none`}
          >
            <Star className="size-5 fill-amber-400" />
          </motion.div>
        ))}

        <div className="relative z-10 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 mb-4">
            <Sparkles className="size-4" /> Get Started with Mentora
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to transform student mentoring at your institution?
          </h2>
          <p className="mt-4 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Discover how Mentora can help your faculty manage mentoring, support students early, and simplify accreditation documentation.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <a href="#book-demo">
              <Button className="h-12 rounded-full px-7 bg-amber-400 text-[#0B2239] hover:bg-amber-300 font-bold">
                Schedule a Free Demo
              </Button>
            </a>
            <a href="#product-tour">
              <Button
                variant="outline"
                className="h-12 rounded-full px-7 border-white/30 bg-white/5 text-white hover:bg-white/15 font-bold"
              >
                Explore Mentora
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* ─── Comprehensive Footer ─── */}
      <footer className="bg-white border-t border-slate-200 pt-14 pb-10 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 pb-12 border-b border-slate-200">
            <div className="col-span-2 sm:col-span-3 lg:col-span-1 space-y-3">
              <Image
                src="/Mentora.png"
                alt="Mentora"
                width={150}
                height={40}
                unoptimized
                className="h-9 w-auto object-contain"
              />
              <p className="text-xs text-slate-500 leading-relaxed">
                AI-powered Student Mentoring Management System for colleges and universities.
              </p>
            </div>

            {[
              {
                heading: "Product",
                links: [
                  { label: "Features", href: "#features" },
                  { label: "Pricing", href: "#pricing" },
                  { label: "AI Features", href: "#ai-capabilities" },
                  { label: "Product Tour", href: "#product-tour" },
                  { label: "Time Calculator", href: "#calculator" },
                ],
              },
              {
                heading: "Solutions",
                links: [
                  { label: "Colleges", href: "#how-it-works" },
                  { label: "Universities", href: "#features" },
                  { label: "Departments", href: "#reports" },
                  { label: "Faculty Mentors", href: "#product-tour" },
                  { label: "Students", href: "#product-tour" },
                ],
              },
              {
                heading: "Resources",
                links: [
                  { label: "Sample Reports", href: "#reports" },
                  { label: "FAQs", href: "#faqs" },
                  { label: "How It Works", href: "#how-it-works" },
                  { label: "Documentation", href: "#faqs" },
                ],
              },
              {
                heading: "Company",
                links: [
                  { label: "About Us", href: "#security" },
                  { label: "Book Demo", href: "#book-demo" },
                  { label: "Login", href: "/login" },
                  { label: "Register Campus", href: "/register" },
                ],
              },
              {
                heading: "Legal",
                links: [
                  { label: "Security & Privacy", href: "#security" },
                  { label: "Data Isolation", href: "#security" },
                  { label: "Confidentiality", href: "#security" },
                ],
              },
            ].map((col) => (
              <div key={col.heading} className="space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0B2239]">
                  {col.heading}
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  {col.links.map((lnk) => (
                    <li key={lnk.label}>
                      <a href={lnk.href} className="hover:text-[#0B2239] transition-colors">
                        {lnk.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© 2026 Mentora — Student Mentoring Management System. All Rights Reserved.</p>
            <div className="flex items-center gap-4">
              <Link href="/login" className="hover:text-[#0B2239] font-semibold">
                Sign In
              </Link>
              <a href="#book-demo" className="hover:text-[#0B2239] font-semibold">
                Book a Demo
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
