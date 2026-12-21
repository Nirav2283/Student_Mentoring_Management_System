"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { SHOWCASE_TABS, type ShowcaseRole } from "./data";

export function ProductShowcase() {
  const [activeRole, setActiveRole] = useState<ShowcaseRole>("admin");
  const [activeViewByRole, setActiveViewByRole] = useState<Record<ShowcaseRole, string>>({
    admin: "overview",
    mentor: "reports",
    student: "ai-voice",
  });

  const currentTab =
    SHOWCASE_TABS.find((t) => t.id === activeRole) ?? SHOWCASE_TABS[0];
  const currentViewId = activeViewByRole[activeRole];
  const currentView =
    currentTab.views.find((v) => v.id === currentViewId) ?? currentTab.views[0];

  return (
    <section
      id="product-preview"
      aria-labelledby="showcase-heading"
      className="mx-auto max-w-[1320px] px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2
            id="showcase-heading"
            className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            Inside Mentora, role by role
          </h2>
          <p
            className="mt-3 max-w-[54ch] text-base leading-relaxed"
            style={{ color: "var(--m-muted)" }}
          >
            Switch between the administrator, mentor, and student views to
            inspect the real product screens.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Product dashboard views"
          className="flex flex-wrap gap-2 self-start lg:self-auto"
        >
          {SHOWCASE_TABS.map((tab) => {
            const selected = tab.id === activeRole;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveRole(tab.id)}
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
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`panel-${currentTab.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${currentTab.id}`}
        className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-12"
      >
        <div className="min-w-0 space-y-5 lg:pt-4">
          <h3
            className="text-2xl font-semibold leading-snug tracking-[-0.02em]"
            style={{ color: "var(--m-ink)" }}
          >
            {currentTab.headline}
          </h3>
          <p
            className="text-[15px] leading-relaxed"
            style={{ color: "var(--m-ink-2)" }}
          >
            {currentTab.description}
          </p>

          {currentTab.views.length > 1 && (
            <div className="pt-2">
              <div
                className="mb-2.5 text-[13px] font-medium"
                style={{ color: "var(--m-muted)" }}
              >
                Available screens
              </div>
              <div className="flex flex-wrap gap-2">
                {currentTab.views.map((view) => {
                  const isActive = view.id === currentView.id;
                  return (
                    <button
                      key={view.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        setActiveViewByRole((prev) => ({
                          ...prev,
                          [activeRole]: view.id,
                        }))
                      }
                      className="cursor-pointer whitespace-nowrap rounded-[6px] border px-3.5 py-2 text-sm font-medium transition-colors"
                      style={
                        isActive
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
                      {view.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {currentView.note && (
            <p
              className="border-l-2 pl-3.5 text-[13px] leading-relaxed"
              style={{
                borderColor: "var(--m-rule-strong)",
                color: "var(--m-muted)",
              }}
            >
              {currentView.note}
            </p>
          )}
        </div>

        <figure className="m-sheet min-w-0 overflow-hidden p-2 sm:p-3">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeRole}-${currentView.id}`}
              initial={{ opacity: 0.25, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.25, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden rounded-[6px]"
              style={{ backgroundColor: "var(--m-sheet)" }}
            >
              <Image
                src={currentView.src}
                alt={currentView.alt}
                width={1440}
                height={900}
                unoptimized
                className="max-h-[540px] h-auto w-full object-contain"
              />
            </motion.div>
          </AnimatePresence>
          <figcaption
            className="mt-2.5 border-t px-1.5 pt-2.5 text-[13px]"
            style={{
              borderColor: "var(--m-rule)",
              color: "var(--m-muted)",
            }}
          >
            {currentView.caption}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
