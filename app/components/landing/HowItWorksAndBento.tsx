"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Building2,
  Upload,
  UserCheck,
  Mic,
  TrendingUp,
  GraduationCap,
  Bell,
  BarChart3,
  MessageSquare,
  MessageCircle,
  History,
  Printer,
  ShieldCheck,
  Landmark,
} from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "Register College",
    desc: "Configure institutes, degrees & departments",
    icon: Building2,
    preview: "DIET • DICA • DIM ready",
  },
  {
    num: "02",
    title: "Import Students",
    desc: "Upload 1,000+ students & mentors via CSV",
    icon: Upload,
    preview: "0 spam emails • Google/OTP",
  },
  {
    num: "03",
    title: "Assign Mentors",
    desc: "Bulk-pair cohorts with start & end dates",
    icon: UserCheck,
    preview: "Balanced mentor workloads",
  },
  {
    num: "04",
    title: "Conduct Sessions",
    desc: "Use AI voice intake & constructive notes",
    icon: Mic,
    preview: "Agenda & stress pre-filled",
  },
  {
    num: "05",
    title: "Track Progress",
    desc: "Monitor attendance, WhatsApp & PDFs",
    icon: TrendingUp,
    preview: "NAAC / NBA audit ready",
  },
];

const BENTO_FEATURES = [
  {
    title: "Bulk Student & Mentor CSV Import",
    desc: "Onboard 1,000+ students in minutes using predefined CSV templates without triggering Gmail spam blocks.",
    icon: Upload,
    span: "md:col-span-2",
    accent: "bg-amber-50 border-amber-200/80",
    badge: "500+ Rows / Upload",
  },
  {
    title: "Batch Semester Promotion",
    desc: "Promote entire cohorts across semesters or mark graduates inactive in one workflow.",
    icon: GraduationCap,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "Bulk Mentor Allocation",
    desc: "Pair multiple students to a mentor at once, edit dates, or end assignments early.",
    icon: UserCheck,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "AI Voice Meetings",
    desc: "Students speak naturally before sessions; mentors get transcripts, stress level & agenda.",
    icon: Mic,
    span: "md:col-span-2",
    accent: "bg-[#0B2239] text-white border-[#0B2239]",
    dark: true,
    badge: "Gemini Powered",
  },
  {
    title: "Automated Reminders",
    desc: "Flag pending students, overdue schedules & pairings expiring within 7 days.",
    icon: Bell,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "Attendance & Stress Analytics",
    desc: "Interactive multi-year charts, monthly breakdowns & department attendance rates.",
    icon: BarChart3,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "Constructive Student Feedback",
    desc: "1-click AI tone polish for student-visible notes while keeping StaffOpinion private.",
    icon: MessageSquare,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "WhatsApp Parent Notifications",
    desc: "Send supportive session summaries in English, Hindi, or Gujarati in one click.",
    icon: MessageCircle,
    span: "",
    accent: "bg-emerald-50/70 border-emerald-200",
  },
  {
    title: "Complete Mentoring History",
    desc: "Searchable, paginated timeline of every session, agenda & follow-up date.",
    icon: History,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "PDF / Print Dossier Generation",
    desc: "Ink-friendly NAAC/NBA mentoring sheets with Student, Mentor & HOD signature blocks.",
    icon: Printer,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "Role-Based Access Control",
    desc: "Dedicated consoles for Administrators, Mentors & Students with strict permissions.",
    icon: ShieldCheck,
    span: "",
    accent: "bg-white border-slate-200",
  },
  {
    title: "Multi-College & Institute Structure",
    desc: "Organize universities into Institutes & Programs (DIET, DICA, DIM) and isolated colleges.",
    icon: Landmark,
    span: "",
    accent: "bg-white border-slate-200",
  },
];

export function HowItWorksAndBento() {
  return (
    <>
      {/* ─── How It Works (5 Steps) ─── */}
      <section
        id="how-it-works"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-white border-b border-slate-100"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-slate-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              How It Works
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Get your campus started in five steps.
            </h2>
            <p className="mt-3 text-slate-600 text-sm sm:text-base">
              Designed for principals, directors, and mentoring coordinators to roll out without complex IT setup.
            </p>
          </div>

          <div className="relative mt-14">
            {/* Connecting line (desktop) */}
            <div className="hidden lg:block absolute top-8 left-[10%] right-[10%] h-0.5 bg-slate-200 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                style={{ transformOrigin: "left" }}
                className="h-full w-full bg-gradient-to-r from-amber-400 via-[#0B2239] to-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.num}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: idx * 0.08 }}
                    className="relative flex flex-col items-center text-center"
                  >
                    <div className="relative z-10 size-16 rounded-2xl bg-white border-2 border-amber-400 shadow-md flex items-center justify-center text-[#0B2239]">
                      <Icon className="size-6" />
                      <span className="absolute -top-2.5 -right-2.5 size-6 rounded-full bg-[#0B2239] text-white text-[11px] font-black flex items-center justify-center">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-[#0B2239]">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {step.desc}
                    </p>
                    <span className="mt-2.5 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {step.preview}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Feature Showcase Bento Grid ─── */}
      <section
        id="features"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F7F9FC] border-b border-slate-200/70"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-block rounded-full bg-amber-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              Complete Feature Suite
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Everything required to run campus mentoring end to end.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-4">
            {BENTO_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: (idx % 4) * 0.05 }}
                  className={`rounded-3xl border p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow ${feat.span} ${feat.accent}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div
                        className={`size-10 rounded-xl flex items-center justify-center ${
                          feat.dark
                            ? "bg-amber-400 text-[#0B2239]"
                            : "bg-slate-100 text-[#0B2239]"
                        }`}
                      >
                        <Icon className="size-5" />
                      </div>
                      {feat.badge && (
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                            feat.dark
                              ? "bg-white/15 text-amber-300"
                              : "bg-amber-200/70 text-[#0B2239]"
                          }`}
                        >
                          {feat.badge}
                        </span>
                      )}
                    </div>
                    <h3
                      className={`text-base font-extrabold ${
                        feat.dark ? "text-white" : "text-[#0B2239]"
                      }`}
                    >
                      {feat.title}
                    </h3>
                    <p
                      className={`mt-2 text-xs sm:text-sm leading-relaxed ${
                        feat.dark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {feat.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
