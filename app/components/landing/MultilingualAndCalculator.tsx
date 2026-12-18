"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  MessageCircle,
  Calculator,
  Clock,
  Check,
  X,
  ShieldCheck,
} from "lucide-react";

type LangKey = "en" | "hi" | "gu";

const WHATSAPP_MESSAGES: Record<
  LangKey,
  { label: string; title: string; message: string; footer: string }
> = {
  en: {
    label: "English",
    title: "Parent Update • English",
    message:
      "Your child has completed today's mentoring session. We discussed interview preparation and agreed on a practice plan.",
    footer: "Next scheduled review: Friday, 4:00 PM • Sent via Mentora",
  },
  hi: {
    label: "हिन्दी",
    title: "अभिभावक अपडेट • हिन्दी",
    message:
      "आपके बच्चे ने आज का मेंटरिंग सत्र पूरा कर लिया है। हमने इंटरव्यू की तैयारी पर चर्चा की और अभ्यास की योजना बनाई है।",
    footer: "अगली समीक्षा: शुक्रवार, शाम 4:00 बजे • Mentora द्वारा",
  },
  gu: {
    label: "ગુજરાતી",
    title: "વાલી અપડેટ • ગુજરાતી",
    message:
      "તમારા બાળકે આજનું મેન્ટરિંગ સત્ર પૂર્ણ કર્યું છે. અમે ઇન્ટરવ્યૂની તૈયારી અંગે ચર્ચા કરી અને અભ્યાસની યોજના બનાવી છે.",
    footer: "આગામી મુલાકાત: શુક્રવાર, સાંજે 4:00 વાગ્યે • Mentora દ્વારા",
  },
};

export function MultilingualAndCalculator() {
  const [lang, setLang] = useState<LangKey>("en");

  const [studentsCount, setStudentsCount] = useState(1000);
  const [sessionsPerYear, setSessionsPerYear] = useState(6);
  const [manualMinutes, setManualMinutes] = useState(15);
  const [mentoraMinutes, setMentoraMinutes] = useState(5);

  const safeStudents = Math.max(0, studentsCount || 0);
  const safeSessions = Math.max(0, sessionsPerYear || 0);
  const safeManual = Math.max(0, manualMinutes || 0);
  const safeMentora = Math.max(0, mentoraMinutes || 0);

  const currentHours = Math.round((safeStudents * safeSessions * safeManual) / 60);
  const mentoraHours = Math.round((safeStudents * safeSessions * safeMentora) / 60);
  const savedHours = Math.max(0, currentHours - mentoraHours);

  const activeMsg = WHATSAPP_MESSAGES[lang];

  return (
    <>
      {/* ─── Multilingual Parent WhatsApp Section ─── */}
      <section className="py-16 sm:py-24 px-4 sm:px-8 bg-white border-b border-slate-100">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
              <MessageCircle className="size-3.5" /> Multilingual Parent Outreach
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              Speak the language every parent understands.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Keep parents informed after important mentoring sessions or absences. Select a language below to preview how Mentora prepares supportive WhatsApp updates—without ever exposing confidential faculty remarks.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {(Object.keys(WHATSAPP_MESSAGES) as LangKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLang(key)}
                  className={`px-5 py-2.5 rounded-full text-sm font-bold border transition-all cursor-pointer ${
                    lang === key
                      ? "bg-[#0B2239] text-white border-[#0B2239] shadow-sm"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {WHATSAPP_MESSAGES[key].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              Opens directly in WhatsApp Web/App with parent phone pre-filled—zero paid messaging APIs required.
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-[#E5DDD5] p-5 sm:p-7 border border-slate-200 shadow-lg">
              <div className="rounded-2xl bg-[#075E54] text-white px-4 py-3 flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-full bg-emerald-400/25 flex items-center justify-center font-bold text-xs">
                    M
                  </div>
                  <div>
                    <div className="text-sm font-bold">Mentora Mentor Desk</div>
                    <div className="text-[11px] text-emerald-100">{activeMsg.title}</div>
                  </div>
                </div>
                <MessageCircle className="size-5 text-emerald-200" />
              </div>

              <motion.div
                key={lang}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl rounded-tl-xs bg-white p-4 sm:p-5 shadow-sm text-sm sm:text-base text-slate-800 leading-relaxed"
              >
                <p>{activeMsg.message}</p>
                <div className="mt-3 pt-2 border-t border-slate-100 text-[11px] font-medium text-slate-500 flex justify-between">
                  <span>{activeMsg.footer}</span>
                  <span className="text-sky-600 font-bold">✓✓</span>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Before vs After Comparison ─── */}
      <section className="bg-[#0B2239] py-16 sm:py-24 px-4 sm:px-8 text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Replace spreadsheets with a structured mentoring system
            </h2>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4 px-1">
                <span className="size-8 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <X className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">Before Mentora</h3>
                  <p className="text-xs text-slate-300">Manual, Disconnected, Reactive</p>
                </div>
              </div>
              <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3 sm:p-4 space-y-2.5">
                {[
                  "Scattered Excel sheets & paper mentoring registers",
                  "Late discovery of stressed or absent students",
                  "Manual follow-up reminders & parent phone calls",
                  "Hours spent formatting NAAC / NBA audit files",
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-xl bg-white/95 text-[#0B2239] px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-3"
                  >
                    <X className="size-4 text-rose-500 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4 px-1">
                <span className="size-8 rounded-lg bg-amber-400 text-[#0B2239] flex items-center justify-center shrink-0">
                  <Check className="size-4 stroke-[2.5]" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">With Mentora</h3>
                  <p className="text-xs text-slate-300">Automated, Unified, Proactive</p>
                </div>
              </div>
              <div className="rounded-2xl border border-sky-400/40 bg-sky-500/5 p-3 sm:p-4 space-y-2.5">
                {[
                  "AI voice pre-mentoring check-ins & stress triage",
                  "Constructive student feedback + private StaffOpinion",
                  "1-click multilingual WhatsApp parent summaries",
                  "Instant printable NAAC / NBA mentoring dossiers",
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-xl bg-white text-[#0B2239] px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-3"
                  >
                    <Check className="size-4 text-emerald-600 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive Time-Saving Calculator ─── */}
      <section
        id="calculator"
        className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F7F9FC] border-b border-slate-200/70"
      >
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-[#0B2239] px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-3">
              <Calculator className="size-3.5" /> Faculty Time-Saving Calculator
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B2239]">
              How much time does your college spend on mentoring paperwork?
            </h2>
            <p className="mt-3 text-slate-600 text-sm sm:text-base">
              Enter your campus numbers to estimate annual faculty hours spent on documentation.
            </p>
          </div>

          <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Number of students
                </span>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={studentsCount}
                  onChange={(e) => setStudentsCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Sessions per student annually
                </span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={sessionsPerYear}
                  onChange={(e) => setSessionsPerYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Manual documentation (min/session)
                </span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Estimated with Mentora (min/session)
                </span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={mentoraMinutes}
                  onChange={(e) => setMentoraMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-[#0B2239] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </label>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#0B2239] text-white p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Clock className="size-4" /> Estimated Annual Time
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm border-b border-white/10 pb-2.5">
                  <span className="text-slate-300">Current documentation</span>
                  <span className="font-bold text-white">{currentHours.toLocaleString()} hours</span>
                </div>
                <div className="flex items-center justify-between text-sm border-b border-white/10 pb-2.5">
                  <span className="text-slate-300">Using Mentora</span>
                  <span className="font-bold text-sky-300">{mentoraHours.toLocaleString()} hours</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-bold text-amber-300">Potential time saved</span>
                  <span className="text-3xl font-black text-amber-400">
                    {savedHours.toLocaleString()} hrs
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Illustrative estimate based on your entered values; actual time savings vary by institution workflow.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
