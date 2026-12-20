"use client";

import React from "react";
import { PROBLEM_ITEMS, WORKFLOW_STEPS } from "./data";

export function ProblemSection() {
  return (
    <section
      aria-labelledby="problem-heading"
      className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="min-w-0">
          <h2
            id="problem-heading"
            className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            Why spreadsheets fail campus mentoring
          </h2>
          <p
            className="mt-4 max-w-[44ch] text-base leading-relaxed"
            style={{ color: "var(--m-muted)" }}
          >
            When every department tracks sessions differently, mentors lose
            context and administrators spend review weeks assembling files by
            hand.
          </p>
        </div>

        <div
          className="divide-y border-y"
          style={{ borderColor: "var(--m-rule)" }}
        >
          {PROBLEM_ITEMS.map((item) => (
            <div
              key={item.index}
              className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4"
            >
              <span
                className="m-tabular text-sm font-medium"
                style={{ color: "var(--m-muted)" }}
              >
                {item.index}
              </span>
              <div className="min-w-0">
                <h3
                  className="text-lg font-semibold tracking-[-0.015em]"
                  style={{ color: "var(--m-ink)" }}
                >
                  {item.title}
                </h3>
                <p
                  className="mt-1.5 max-w-[58ch] text-[15px] leading-relaxed"
                  style={{ color: "var(--m-ink-2)" }}
                >
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="border-y"
      style={{
        backgroundColor: "var(--m-desk)",
        borderColor: "var(--m-rule)",
      }}
    >
      <div className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-2xl">
          <h2
            id="how-heading"
            className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            How Mentora works across a semester
          </h2>
          <p
            className="mt-4 max-w-[54ch] text-base leading-relaxed"
            style={{ color: "var(--m-ink-2)" }}
          >
            Four practical steps from Excel roster upload to signed department
            records.
          </p>
        </div>

        <ol className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => (
            <li
              key={item.step}
              className="border-t pt-5"
              style={{ borderColor: "var(--m-ink)" }}
            >
              <span
                className="m-tabular text-sm font-medium"
                style={{ color: "var(--m-muted)" }}
              >
                Step {item.step}
              </span>
              <h3
                className="mt-2.5 text-lg font-semibold leading-snug tracking-[-0.015em]"
                style={{ color: "var(--m-ink)" }}
              >
                {item.title}
              </h3>
              <p
                className="mt-2 text-[15px] leading-relaxed"
                style={{ color: "var(--m-ink-2)" }}
              >
                {item.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
