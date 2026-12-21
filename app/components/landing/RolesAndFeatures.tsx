"use client";

import React, { useState } from "react";
import { Check, MessageCircle, RotateCcw, Sparkles } from "lucide-react";
import {
  CORE_FEATURES,
  ROLE_BENEFITS,
  WA_PREVIEWS,
  type LangKey,
} from "./data";

export function RolesSection() {
  return (
    <section
      aria-labelledby="roles-heading"
      className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="max-w-2xl">
        <h2
          id="roles-heading"
          className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
          style={{ color: "var(--m-ink)" }}
        >
          Built for every role in campus mentoring
        </h2>
        <p
          className="mt-3 max-w-[54ch] text-base leading-relaxed"
          style={{ color: "var(--m-muted)" }}
        >
          Each stakeholder works in the exact view they need, with private
          faculty notes separated from student-visible feedback.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
        {ROLE_BENEFITS.map((group) => (
          <div
            key={group.role}
            className="border-t-2 pt-6"
            style={{ borderColor: "var(--m-ink)" }}
          >
            <h3
              className="text-xl font-semibold tracking-[-0.015em]"
              style={{ color: "var(--m-ink)" }}
            >
              {group.role}
            </h3>
            <p
              className="mt-2 text-[15px] leading-relaxed"
              style={{ color: "var(--m-muted)" }}
            >
              {group.summary}
            </p>
            <ul className="mt-5 space-y-3">
              {group.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-[15px] leading-snug"
                  style={{ color: "var(--m-ink-2)" }}
                >
                  <Check
                    className="mt-0.5 size-4 shrink-0"
                    style={{ color: "var(--m-ink)" }}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CoreFeaturesSection() {
  const [isPolished, setIsPolished] = useState(false);
  const [lang, setLang] = useState<LangKey>("en");

  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="border-y"
      style={{
        backgroundColor: "var(--m-desk)",
        borderColor: "var(--m-rule)",
      }}
    >
      <div className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="min-w-0">
            <h2
              id="features-heading"
              className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
              style={{ color: "var(--m-ink)" }}
            >
              Core mentoring features
            </h2>
            <p
              className="mt-4 max-w-[44ch] text-base leading-relaxed"
              style={{ color: "var(--m-ink-2)" }}
            >
              Everything a college needs to coordinate assignments, capture
              meetings, monitor participation, and produce review-ready reports.
            </p>
          </div>

          <dl
            className="divide-y border-y"
            style={{ borderColor: "var(--m-rule-strong)" }}
          >
            {CORE_FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="grid grid-cols-1 gap-1.5 py-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-baseline sm:gap-6"
              >
                <dt
                  className="text-[16px] font-semibold"
                  style={{ color: "var(--m-ink)" }}
                >
                  {feature.title}
                </dt>
                <dd
                  className="text-[15px] leading-relaxed"
                  style={{ color: "var(--m-ink-2)" }}
                >
                  {feature.description}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Interactive AI Tone Polish */}
          <div className="m-sheet flex flex-col justify-between p-6 sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3
                  className="text-lg font-semibold"
                  style={{ color: "var(--m-ink)" }}
                >
                  Constructive feedback polish
                </h3>
                {isPolished && (
                  <button
                    type="button"
                    onClick={() => setIsPolished(false)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium transition-opacity hover:opacity-75"
                    style={{ color: "var(--m-muted)" }}
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
              <p
                className="mt-1.5 text-sm leading-relaxed"
                style={{ color: "var(--m-muted)" }}
              >
                Turn rough mentor shorthand into supportive guidance shared with
                the student. Private staff notes remain strictly internal.
              </p>

              <div
                className="mt-5 rounded-[6px] border p-4 text-[15px] leading-relaxed transition-colors"
                style={
                  isPolished
                    ? {
                        backgroundColor: "var(--m-success-soft)",
                        borderColor: "color-mix(in oklch, var(--m-success) 35%, transparent)",
                        color: "var(--m-ink)",
                      }
                    : {
                        backgroundColor: "var(--m-paper)",
                        borderColor: "var(--m-rule)",
                        color: "var(--m-ink-2)",
                      }
                }
                aria-live="polite"
              >
                {isPolished
                  ? "Practise a one-minute introduction using your final-year project. We will review your progress together during Friday's mock interview."
                  : "Student lacks confidence during interviews."}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsPolished(true)}
                className="m-btn-primary cursor-pointer"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Make constructive
              </button>
              <span
                className="text-[13px]"
                style={{ color: "var(--m-muted)" }}
              >
                {isPolished ? "Polished student-facing note" : "Sample mentor draft"}
              </span>
            </div>
          </div>

          {/* Interactive Multilingual WhatsApp Preview */}
          <div className="m-sheet flex flex-col justify-between p-6 sm:p-7">
            <div>
              <h3
                className="text-lg font-semibold"
                style={{ color: "var(--m-ink)" }}
              >
                Multilingual parent updates
              </h3>
              <p
                className="mt-1.5 text-sm leading-relaxed"
                style={{ color: "var(--m-muted)" }}
              >
                Prepare post-session summaries in the language parents read best
                and open directly in WhatsApp with one click.
              </p>

              <div
                role="tablist"
                aria-label="Parent update language"
                className="mt-5 flex flex-wrap gap-2"
              >
                {(Object.keys(WA_PREVIEWS) as LangKey[]).map((key) => {
                  const selected = lang === key;
                  return (
                    <button
                      key={key}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => setLang(key)}
                      className="cursor-pointer whitespace-nowrap rounded-[6px] border px-3.5 py-2 text-sm font-medium transition-colors"
                      style={
                        selected
                          ? {
                              backgroundColor: "var(--m-accent)",
                              borderColor: "var(--m-accent)",
                              color: "var(--m-accent-ink)",
                            }
                          : {
                              backgroundColor: "var(--m-sheet)",
                              borderColor: "var(--m-rule-strong)",
                              color: "var(--m-ink-2)",
                            }
                      }
                    >
                      {WA_PREVIEWS[key].label}
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-4 rounded-[6px] border p-4 text-[15px] leading-relaxed"
                style={{
                  backgroundColor: "var(--m-success-soft)",
                  borderColor: "color-mix(in oklch, var(--m-success) 32%, transparent)",
                  color: "var(--m-ink)",
                }}
                aria-live="polite"
              >
                {WA_PREVIEWS[lang].text}
              </div>
            </div>

            <div
              className="mt-5 flex items-center gap-2 text-[13px]"
              style={{ color: "var(--m-muted)" }}
            >
              <MessageCircle
                className="size-4 shrink-0"
                style={{ color: "var(--m-success)" }}
                aria-hidden="true"
              />
              <span>No paid WhatsApp API subscription required.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
