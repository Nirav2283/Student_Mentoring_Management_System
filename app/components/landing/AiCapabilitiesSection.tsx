"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  Bot,
  Sparkles,
  CalendarCheck,
  MessageCircle,
  Eye,
  Play,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";

type AiTab =
  | "feedback"
  | "voice"
  | "admin"
  | "agenda"
  | "parent"
  | "insights";

const AI_TABS: {
  id: AiTab;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "feedback", title: "Smart Feedback", subtitle: "Rewrite rough mentor notes", icon: Sparkles },
  { id: "voice", title: "AI Voice Check-in", subtitle: "Play sample student conversation", icon: Mic },
  { id: "admin", title: "AI Admin Assistant", subtitle: "Ask predefined campus questions", icon: Bot },
  { id: "agenda", title: "Meeting Preparation", subtitle: "Generate sample meeting agenda", icon: CalendarCheck },
  { id: "parent", title: "Parent Communication", subtitle: "Generate multilingual messages", icon: MessageCircle },
  { id: "insights", title: "Student Insights", subtitle: "Highlight concerns for faculty", icon: Eye },
];

export function AiCapabilitiesSection() {
  const [activeTab, setActiveTab] = useState<AiTab>("feedback");
  const [isPolished, setIsPolished] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [adminQueryIdx, setAdminQueryIdx] = useState(0);
  const [agendaGenerated, setAgendaGenerated] = useState(false);

  const adminQueries = [
    {
      q: "Which students reported HIGH stress this week?",
      a: "3 students in Sem 4 & Sem 6 flagged HIGH stress during voice check-in (e.g., Rohan Verma — backlog anxiety; Priya Nair — placement prep). Recommended immediate mentor follow-up.",
    },
    {
      q: "Show departments with lowest attendance this month",
      a: "Diploma Mechanical (81.4%) and B.Tech Civil (84.2%) have the highest missed sessions. 14 parent WhatsApp reminders are queued.",
    },
    {
      q: "Which mentors have pending students overdue?",
      a: "2 mentors have 5 overdue pairings whose scheduled NextMentoringDate passed more than 3 days ago.",
    },
  ];

  return (
    <section
      id="ai-capabilities"
      className="py-16 sm:py-24 px-4 sm:px-8 bg-[#0B2239] text-white border-b border-white/10"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 px-3.5 py-1 text-xs font-bold uppercase tracking-wider mb-4">
            <Sparkles className="size-3.5" /> Meet Mentora AI
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Your intelligent assistant for everyday mentoring.
          </h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base leading-relaxed">
            Click any AI capability below to try an interactive demonstration right on this page.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Feature List */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {AI_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-3.5 rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                    selected
                      ? "bg-white/12 border-amber-400/70 shadow-lg"
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  }`}
                >
                  <div
                    className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                      selected ? "bg-amber-400 text-[#0B2239]" : "bg-white/10 text-amber-300"
                    }`}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-white">{tab.title}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{tab.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Interactive Demo Box */}
          <div className="lg:col-span-7 rounded-3xl bg-slate-950/70 border border-white/15 p-6 sm:p-8 flex flex-col justify-between min-h-[380px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                {activeTab === "feedback" && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        Interactive Tone Polish Demo
                      </span>
                      {isPolished && (
                        <button
                          type="button"
                          onClick={() => setIsPolished(false)}
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                        >
                          <RotateCcw className="size-3.5" /> Reset
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-slate-400">
                        Original mentor feedback
                      </div>
                      <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-100">
                        &ldquo;Student lacks confidence during interviews.&rdquo;
                      </div>
                    </div>

                    <div>
                      <Button
                        type="button"
                        onClick={() => setIsPolished(true)}
                        className="rounded-full bg-amber-400 text-[#0B2239] hover:bg-amber-300 font-bold gap-2"
                      >
                        <Sparkles className="size-4" />
                        Make Constructive
                      </Button>
                    </div>

                    {isPolished && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-2"
                      >
                        <div className="text-xs font-semibold text-emerald-300">
                          AI-generated constructive feedback
                        </div>
                        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-50 leading-relaxed">
                          &ldquo;Practise a one-minute introduction using your final-year project. We&apos;ll review your progress together during Friday&apos;s mock interview.&rdquo;
                        </div>
                      </motion.div>
                    )}

                    <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
                      <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                      Confidential internal notes remain safely inside private StaffOpinion.
                    </div>
                  </>
                )}

                {activeTab === "voice" && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
                        Sample Student Voice Check-in
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setVoicePlaying(!voicePlaying)}
                        className="rounded-full bg-sky-400 text-[#0B2239] hover:bg-sky-300 font-bold gap-1.5"
                      >
                        <Play className="size-3.5 fill-current" />
                        {voicePlaying ? "Pause Sample" : "Play Sample Conversation"}
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5 h-12 px-4 rounded-2xl bg-white/5 border border-white/10">
                      {Array.from({ length: 24 }).map((_, i) => (
                        <motion.span
                          key={i}
                          animate={
                            voicePlaying
                              ? { height: ["20%", "85%", "30%"] }
                              : { height: "30%" }
                          }
                          transition={{
                            duration: 0.7,
                            repeat: voicePlaying ? Infinity : 0,
                            delay: i * 0.05,
                          }}
                          className="flex-1 rounded-full bg-sky-400"
                        />
                      ))}
                    </div>

                    <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2.5 text-sm">
                      <p className="text-sky-300 font-semibold">
                        AI Assistant: &ldquo;Hi Aarav, how are your Semester 5 subjects and lab deadlines feeling this week?&rdquo;
                      </p>
                      <p className="text-slate-200">
                        Student: &ldquo;Algorithms is going well, but I missed two DBMS labs because of placement prep and feel a bit stressed.&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                      <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300">
                        Stress: MEDIUM
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300">
                        Learner: AVERAGE
                      </span>
                      <span className="px-3 py-1 rounded-full bg-white/10 text-slate-200">
                        Topic: Missed DBMS Labs &amp; Placement Balance
                      </span>
                    </div>
                  </>
                )}

                {activeTab === "admin" && (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      AI Admin Assistant — Click a Query
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {adminQueries.map((item, idx) => (
                        <button
                          key={item.q}
                          type="button"
                          onClick={() => setAdminQueryIdx(idx)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            adminQueryIdx === idx
                              ? "bg-amber-400 text-[#0B2239] border-amber-400 font-bold"
                              : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          {item.q}
                        </button>
                      ))}
                    </div>
                    <div className="rounded-2xl bg-white/5 border border-white/15 p-5 space-y-2">
                      <div className="text-xs font-bold text-amber-300">Mentora AI Answer</div>
                      <p className="text-sm text-slate-100 leading-relaxed">
                        {adminQueries[adminQueryIdx].a}
                      </p>
                    </div>
                  </>
                )}

                {activeTab === "agenda" && (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Pre-Session Agenda Generator
                    </span>
                    <p className="text-sm text-slate-300">
                      Mentora turns student voice intake transcripts into structured mentor agendas before the meeting begins.
                    </p>
                    <Button
                      type="button"
                      onClick={() => setAgendaGenerated(true)}
                      className="rounded-full bg-amber-400 text-[#0B2239] hover:bg-amber-300 font-bold gap-2"
                    >
                      <CalendarCheck className="size-4" />
                      {agendaGenerated ? "Agenda Generated" : "Generate Sample Agenda"}
                    </Button>
                    {agendaGenerated && (
                      <div className="rounded-2xl bg-white/5 border border-emerald-400/30 p-4 space-y-2 text-sm text-slate-100">
                        <div className="font-bold text-emerald-300">Suggested Session Agenda:</div>
                        <ul className="list-disc pl-5 space-y-1 text-slate-200">
                          <li>Review missed DBMS lab schedule &amp; recovery plan</li>
                          <li>Balance final-year project milestones with mock interviews</li>
                          <li>Confirm next check-in date before semester mid-terms</li>
                        </ul>
                      </div>
                    )}
                  </>
                )}

                {activeTab === "parent" && (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      AI Parent Summary Drafting
                    </span>
                    <p className="text-sm text-slate-300">
                      After any session—especially when a student is absent or stressed—draft a warm, clear WhatsApp message in English, हिन्दी, or ગુજરાતી without ever exposing internal StaffOpinion.
                    </p>
                    <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/30 p-4 text-sm text-emerald-50 leading-relaxed">
                      &ldquo;Dear Parent, Aarav completed today&apos;s mentoring session. We discussed interview preparation and agreed on a weekly study plan. Next review: Dec 24.&rdquo;
                    </div>
                  </>
                )}

                {activeTab === "insights" && (
                  <>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Faculty Review Insights
                    </span>
                    <div className="space-y-3">
                      <div className="rounded-2xl bg-rose-500/10 border border-rose-400/30 p-4">
                        <div className="text-xs font-bold text-rose-300">HIGH STRESS ALERT</div>
                        <div className="text-sm text-white font-semibold mt-1">
                          3 students flagged academic overload before end-semester exams.
                        </div>
                      </div>
                      <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-4">
                        <div className="text-xs font-bold text-amber-300">ATTENDANCE TREND</div>
                        <div className="text-sm text-white font-semibold mt-1">
                          2 consecutive missed sessions detected in Sem 4 Mechanical batch.
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
