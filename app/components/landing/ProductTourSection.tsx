"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Upload,
  UserCheck,
  Sparkles,
  BarChart3,
  Users,
  Calendar,
  MessageCircle,
  Printer,
  Mic,
  History,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

type RoleKey = "admin" | "mentor" | "student";

const ROLE_CONFIG: Record<
  RoleKey,
  {
    label: string;
    tagline: string;
    features: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
  }
> = {
  admin: {
    label: "Administrator",
    tagline: "Campus-wide visibility across institutes, departments, mentors & audits",
    features: [
      { id: "analytics", label: "Dashboard analytics", icon: LayoutDashboard },
      { id: "csv", label: "Bulk CSV import", icon: Upload },
      { id: "assign", label: "Mentor assignment", icon: UserCheck },
      { id: "ai-admin", label: "AI assistant", icon: Sparkles },
      { id: "attendance", label: "Attendance reports", icon: BarChart3 },
    ],
  },
  mentor: {
    label: "Mentor",
    tagline: "Zero-friction session logging, early stress alerts & parent outreach",
    features: [
      { id: "assigned", label: "Assigned students", icon: Users },
      { id: "schedule", label: "Meeting scheduling", icon: Calendar },
      { id: "feedback", label: "AI-assisted feedback", icon: Sparkles },
      { id: "parent", label: "Parent communication", icon: MessageCircle },
      { id: "print", label: "Printable records", icon: Printer },
    ],
  },
  student: {
    label: "Student",
    tagline: "Voice-first check-ins, clear action items & transparent progress",
    features: [
      { id: "personal", label: "Personal dashboard", icon: LayoutDashboard },
      { id: "voice", label: "AI voice check-in", icon: Mic },
      { id: "history", label: "Mentoring history", icon: History },
      { id: "progress", label: "Progress tracking", icon: TrendingUp },
      { id: "upcoming", label: "Upcoming meetings", icon: Clock },
    ],
  },
};

export function ProductTourSection() {
  const [role, setRole] = useState<RoleKey>("admin");
  const [activeFeature, setActiveFeature] = useState<string>("analytics");

  const handleRoleChange = (nextRole: RoleKey) => {
    setRole(nextRole);
    setActiveFeature(ROLE_CONFIG[nextRole].features[0].id);
  };

  const currentRole = ROLE_CONFIG[role];

  return (
    <section
      id="product-tour"
      className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F7F9FC] border-b border-slate-200/70"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-3xl mx-auto">
          <span className="inline-block rounded-full bg-amber-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
            Interactive Product Tour
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
            One platform. Three perspectives.
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base">
            Explore how Administrators, Mentors, and Students collaborate in Mentora—no account required.
          </p>
        </div>

        {/* Role Tabs */}
        <div className="mt-10 flex justify-center">
          <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 border border-slate-300/60 gap-1">
            {(Object.keys(ROLE_CONFIG) as RoleKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleRoleChange(key)}
                className={`px-5 sm:px-7 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  role === key
                    ? "bg-[#0B2239] text-white shadow-md"
                    : "text-slate-600 hover:text-[#0B2239]"
                }`}
              >
                {ROLE_CONFIG[key].label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Preview Frame */}
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Sidebar of Preview */}
            <div className="lg:col-span-4 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-600">
                  {currentRole.label} Console
                </div>
                <p className="text-sm text-slate-600 mt-1 mb-5">
                  {currentRole.tagline}
                </p>

                <div className="space-y-1.5">
                  {currentRole.features.map((feat) => {
                    const Icon = feat.icon;
                    const isActive = activeFeature === feat.id;
                    return (
                      <button
                        key={feat.id}
                        type="button"
                        onClick={() => setActiveFeature(feat.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all text-left cursor-pointer ${
                          isActive
                            ? "bg-amber-400 text-[#0B2239] shadow-xs font-bold"
                            : "text-slate-700 hover:bg-slate-200/60"
                        }`}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span>{feat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500">
                Sample campus preview • Fictional demo data
              </div>
            </div>

            {/* Right Dynamic Preview Canvas */}
            <div className="lg:col-span-8 p-6 sm:p-8 bg-white min-h-[380px] flex flex-col justify-between">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${role}-${activeFeature}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-5"
                >
                  {role === "admin" && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-extrabold text-[#0B2239]">
                            {activeFeature === "analytics" && "Campus Mentoring Overview"}
                            {activeFeature === "csv" && "Bulk Student & Mentor CSV Import"}
                            {activeFeature === "assign" && "Bulk Mentor Assignment"}
                            {activeFeature === "ai-admin" && "AI Admin Assistant"}
                            {activeFeature === "attendance" && "Department Attendance & Stress Summary"}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            DIET • DICA • DIM — Academic Year 2026
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-xs font-bold">
                          Live Demo View
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          { k: "Total Students", v: "1,240" },
                          { k: "Active Mentors", v: "64" },
                          { k: "Pending Students", v: "18" },
                          { k: "Attendance Rate", v: "93.4%" },
                        ].map((stat) => (
                          <div key={stat.k} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                            <div className="text-[11px] font-bold uppercase text-slate-500">{stat.k}</div>
                            <div className="text-2xl font-black text-[#0B2239] mt-1">{stat.v}</div>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 flex justify-between">
                          <span>Institute / Department</span>
                          <span>Mentor Load &amp; Attendance</span>
                        </div>
                        <div className="divide-y divide-slate-100 text-sm">
                          {[
                            { dept: "DIET • B.Tech CSE", load: "22 mentees • 95% present", badge: "On Track" },
                            { dept: "DIET-DIP • Diploma CSE", load: "18 mentees • 91% present", badge: "On Track" },
                            { dept: "DICA • BCA", load: "16 mentees • 2 high-stress", badge: "Review" },
                          ].map((row) => (
                            <div key={row.dept} className="px-4 py-3 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-[#0B2239]">{row.dept}</div>
                                <div className="text-xs text-slate-500">{row.load}</div>
                              </div>
                              <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                  row.badge === "Review"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {row.badge}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {role === "mentor" && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-extrabold text-[#0B2239]">
                            {activeFeature === "assigned" && "Assigned Students & Pending Queue"}
                            {activeFeature === "schedule" && "Upcoming Mentoring Schedule"}
                            {activeFeature === "feedback" && "AI-Assisted Constructive Feedback"}
                            {activeFeature === "parent" && "1-Click Parent WhatsApp Summary"}
                            {activeFeature === "print" && "Official NAAC / NBA Mentoring Dossier"}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Prof. Kavita Mehta • Computer Science &amp; Engineering
                          </p>
                        </div>
                        <span className="rounded-full bg-amber-100 text-[#0B2239] px-3 py-1 text-xs font-bold">
                          3 Expiring Soon
                        </span>
                      </div>

                      <div className="space-y-3">
                        {[
                          {
                            name: "Aarav Patel (Sem 6)",
                            status: "Pending • Absent last session",
                            stress: "MEDIUM",
                            action: "WhatsApp Parent",
                          },
                          {
                            name: "Diya Shah (Sem 4)",
                            status: "Scheduled • 22 Dec",
                            stress: "LOW",
                            action: "Record Session",
                          },
                          {
                            name: "Rohan Verma (Sem 8)",
                            status: "High Stress Flagged via Voice",
                            stress: "HIGH",
                            action: "View AI Intake",
                          },
                        ].map((s) => (
                          <div
                            key={s.name}
                            className="rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <div className="font-bold text-[#0B2239] flex items-center gap-2">
                                {s.name}
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    s.stress === "HIGH"
                                      ? "bg-rose-100 text-rose-700"
                                      : s.stress === "MEDIUM"
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-emerald-100 text-emerald-700"
                                  }`}
                                >
                                  {s.stress} STRESS
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">{s.status}</div>
                            </div>
                            <span className="inline-flex items-center justify-center rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0B2239]">
                              {s.action}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {role === "student" && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-extrabold text-[#0B2239]">
                            {activeFeature === "personal" && "Student Mentoring Dashboard"}
                            {activeFeature === "voice" && "Pre-Mentoring AI Voice Check-in"}
                            {activeFeature === "history" && "Verified Mentoring History"}
                            {activeFeature === "progress" && "Semester Progress & Action Items"}
                            {activeFeature === "upcoming" && "Next Scheduled Mentoring Session"}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Aarav Patel • Enrollment 23010101588 • Mentor: Prof. Kavita Mehta
                          </p>
                        </div>
                        <span className="rounded-full bg-sky-100 text-sky-800 px-3 py-1 text-xs font-bold">
                          Active Pairing
                        </span>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase text-slate-500">
                            Latest Session Feedback
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="size-3.5" /> Present
                          </span>
                        </div>
                        <p className="text-sm text-[#0B2239] font-medium leading-relaxed">
                          &ldquo;Great improvement in Data Structures lab scores. Practise a 1-minute intro on your mini-project before Friday&apos;s mock interview.&rdquo;
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 text-xs">
                          <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-semibold text-slate-700">
                            Next Meeting: 24 Dec 2026
                          </span>
                          <span className="rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-[#0B2239]">
                            Private Staff Notes Hidden
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex items-center gap-3">
                        <AlertTriangle className="size-5 text-amber-600 shrink-0" />
                        <p className="text-xs text-slate-700">
                          Complete your 2-minute <strong>AI Voice Check-in</strong> before your meeting so your mentor receives your topics in advance.
                        </p>
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
