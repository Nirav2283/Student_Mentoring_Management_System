"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Play, X } from "lucide-react";
import { FAQS } from "./data";

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="mx-auto max-w-[920px] px-5 py-20 sm:px-8 sm:py-28"
    >
      <h2
        id="faq-heading"
        className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
        style={{ color: "var(--m-ink)" }}
      >
        Frequently asked questions
      </h2>

      <div
        className="mt-10 divide-y border-y"
        style={{ borderColor: "var(--m-rule)" }}
      >
        {FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          const panelId = `faq-panel-${idx}`;
          const btnId = `faq-btn-${idx}`;
          return (
            <div key={item.q}>
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-base font-medium transition-opacity hover:opacity-80 sm:text-[17px]"
                style={{ color: "var(--m-ink)" }}
              >
                <span>{item.q}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`size-4 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                    }`}
                  style={{ color: "var(--m-muted)" }}
                />
              </button>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="max-w-[65ch] pb-5 pr-8 text-[15px] leading-relaxed"
                  style={{ color: "var(--m-ink-2)" }}
                >
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function FinalCtaSection({
  onOpenVideo,
}: {
  onOpenVideo: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    institution: "",
    email: "",
    mobileNo: "",
    message: "",
    role: "Principal / Dean",
    requestedPlan: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ planName?: string }>;
      if (custom.detail?.planName) {
        setForm((prev) => ({
          ...prev,
          requestedPlan: custom.detail.planName || "",
        }));
      }
    };
    window.addEventListener("mentora:select-demo-plan", handler);
    return () => window.removeEventListener("mentora:select-demo-plan", handler);
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSubmittedEmail(null);

    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.message || "Could not submit your request. Please try again.");
        return;
      }

      setSubmittedEmail(form.email);
      setForm({
        name: "",
        institution: "",
        email: "",
        mobileNo: "",
        message: "",
        role: "Principal / Dean",
        requestedPlan: "",
      });
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="book-demo"
      aria-labelledby="cta-heading"
      className="border-t"
      style={{
        backgroundColor: "var(--m-desk)",
        borderColor: "var(--m-rule)",
      }}
    >
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-start gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div className="min-w-0">
          <h2
            id="cta-heading"
            className="text-3xl font-semibold leading-[1.08] tracking-[-0.025em] sm:text-4xl"
            style={{ color: "var(--m-ink)" }}
          >
            Schedule a walkthrough for your campus
          </h2>
          <p
            className="mt-4 max-w-[46ch] text-base leading-relaxed"
            style={{ color: "var(--m-ink-2)" }}
          >
            See how Mentora handles your institute structure, Excel imports,
            mentor pairings, AI voice check-ins, and printable records.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenVideo}
              className="m-btn-secondary cursor-pointer"
            >
              <Play
                className="size-4"
                style={{ color: "var(--m-ink)" }}
                aria-hidden="true"
              />
              Watch walkthrough
            </button>
            <Link
              href="/register"
              className="px-2 py-2 text-sm font-medium underline underline-offset-4 transition-opacity hover:opacity-75"
              style={{ color: "var(--m-ink)" }}
            >
              Create a pilot account
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="m-sheet space-y-4 p-6 sm:p-8"
        >
          {/* {form.requestedPlan ? (
            <div
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: "var(--m-rule)",
                backgroundColor: "var(--m-desk)",
                color: "var(--m-ink)",
              }}
            >
              <span>
                Demo requested for: <strong>{form.requestedPlan}</strong> Plan
              </span>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, requestedPlan: "" }))}
                className="text-xs underline opacity-75 hover:opacity-100"
              >
                Clear
              </button>
            </div>
          ) : null} */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="demo-name"
                className="mb-1.5 block text-sm font-medium"
                style={{ color: "var(--m-ink)" }}
              >
                Full name
              </label>
              <input
                id="demo-name"
                name="name"
                type="text"
                required
                disabled={submitting}
                placeholder="Dr. Rajesh Mehta"
                value={form.name}
                onChange={(e) => {
                  setErrorMsg(null);
                  setSubmittedEmail(null);
                  setForm({ ...form, name: e.target.value });
                }}
                className="m-input"
              />
            </div>

            <div>
              <label
                htmlFor="demo-role"
                className="mb-1.5 block text-sm font-medium"
                style={{ color: "var(--m-ink)" }}
              >
                Your role
              </label>
              <select
                id="demo-role"
                name="role"
                disabled={submitting}
                value={form.role}
                onChange={(e) => {
                  setErrorMsg(null);
                  setSubmittedEmail(null);
                  setForm({ ...form, role: e.target.value });
                }}
                className="m-input"
              >
                <option>Principal / Dean</option>
                <option>University Administrator</option>
                <option>HOD</option>
                <option>Academic Coordinator</option>
                <option>Faculty Mentor</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="demo-institution"
              className="mb-1.5 block text-sm font-medium"
              style={{ color: "var(--m-ink)" }}
            >
              College or university
            </label>
            <input
              id="demo-institution"
              name="institution"
              type="text"
              required
              disabled={submitting}
              placeholder="Institute or University name"
              value={form.institution}
              onChange={(e) => {
                setErrorMsg(null);
                setSubmittedEmail(null);
                setForm({ ...form, institution: e.target.value });
              }}
              className="m-input"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="demo-email"
                className="mb-1.5 block text-sm font-medium"
                style={{ color: "var(--m-ink)" }}
              >
                Official email address
              </label>
              <input
                id="demo-email"
                name="email"
                type="email"
                required
                disabled={submitting}
                placeholder="name@college.edu"
                value={form.email}
                onChange={(e) => {
                  setErrorMsg(null);
                  setSubmittedEmail(null);
                  setForm({ ...form, email: e.target.value });
                }}
                className="m-input"
              />
            </div>

            <div>
              <label
                htmlFor="demo-mobile"
                className="mb-1.5 block text-sm font-medium"
                style={{ color: "var(--m-ink)" }}
              >
                Mobile number{" "}
                <span className="font-normal" style={{ color: "var(--m-muted)" }}>
                  (optional)
                </span>
              </label>
              <input
                id="demo-mobile"
                name="mobileNo"
                type="tel"
                disabled={submitting}
                placeholder="+91 98765 43210"
                value={form.mobileNo}
                onChange={(e) => {
                  setErrorMsg(null);
                  setSubmittedEmail(null);
                  setForm({ ...form, mobileNo: e.target.value });
                }}
                className="m-input"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="demo-message"
              className="mb-1.5 block text-sm font-medium"
              style={{ color: "var(--m-ink)" }}
            >
              Message or requirements{" "}
              <span className="font-normal" style={{ color: "var(--m-muted)" }}>
                (optional)
              </span>
            </label>
            <textarea
              id="demo-message"
              name="message"
              rows={3}
              disabled={submitting}
              placeholder="Tell us about your number of departments, students, or preferred walkthrough time."
              value={form.message}
              onChange={(e) => {
                setErrorMsg(null);
                setSubmittedEmail(null);
                setForm({ ...form, message: e.target.value });
              }}
              className="m-input min-h-[96px] py-3 resize-y"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="m-btn-primary w-full cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Submitting request...
              </>
            ) : (
              "Request a demo"
            )}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[6px] border border-red-300 bg-red-50 p-3.5 text-sm leading-relaxed text-red-900"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {submittedEmail && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[6px] border p-3.5 text-sm leading-relaxed"
              style={{
                backgroundColor: "var(--m-success-soft)",
                borderColor: "color-mix(in oklch, var(--m-success) 35%, transparent)",
                color: "var(--m-ink)",
              }}
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                style={{ color: "var(--m-success)" }}
                aria-hidden="true"
              />
              <span>
                Demo request received. Our team will reach out to{" "}
                <strong>{submittedEmail}</strong> shortly.
              </span>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}

export function Footer({ onOpenVideo }: { onOpenVideo: () => void }) {
  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: "var(--m-paper)",
        borderColor: "var(--m-rule)",
      }}
    >
      <div className="mx-auto max-w-[1320px] px-5 py-14 sm:px-8 sm:py-16">
        <div
          className="flex flex-col items-start justify-between gap-4 border-b pb-10 sm:flex-row sm:items-center"
          style={{ borderColor: "var(--m-rule)" }}
        >
          <Image
            src="/Mentora.webp"
            alt="Mentora"
            width={136}
            height={36}
            unoptimized
            className="h-8 w-auto object-contain"
          />
          <p className="text-sm" style={{ color: "var(--m-muted)" }}>
            Student Mentoring Management System for colleges and universities.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 py-10 text-sm sm:grid-cols-3">
          <div className="space-y-3">
            <div className="font-semibold" style={{ color: "var(--m-ink)" }}>
              Product
            </div>
            <ul className="space-y-2.5" style={{ color: "var(--m-ink-2)" }}>
              <li>
                <a href="#features" className="hover:underline underline-offset-4">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:underline underline-offset-4">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#product-preview" className="hover:underline underline-offset-4">
                  Product Preview
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="font-semibold" style={{ color: "var(--m-ink)" }}>
              Resources
            </div>
            <ul className="space-y-2.5" style={{ color: "var(--m-ink-2)" }}>
              <li>
                <a href="#faq" className="hover:underline underline-offset-4">
                  FAQ
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenVideo}
                  className="cursor-pointer hover:underline underline-offset-4"
                >
                  Watch walkthrough
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="font-semibold" style={{ color: "var(--m-ink)" }}>
              Account
            </div>
            <ul className="space-y-2.5" style={{ color: "var(--m-ink-2)" }}>
              <li>
                <Link href="/login" className="hover:underline underline-offset-4">
                  Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:underline underline-offset-4">
                  Register
                </Link>
              </li>
              <li>
                <a href="#book-demo" className="hover:underline underline-offset-4">
                  Book a Demo
                </a>
              </li>
            </ul>
          </div>
        </div>

        <p className="text-[13px]" style={{ color: "var(--m-muted)" }}>
          © 2026 Mentora. Student Mentoring Management System.
        </p>
      </div>
    </footer>
  );
}

export function VideoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "oklch(14% 0.01 50 / 0.78)" }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-[10px]"
            style={{
              backgroundColor: "var(--m-board)",
              color: "var(--m-board-ink)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: "oklch(32% 0.01 50)" }}
            >
              <span
                id="video-modal-title"
                className="text-sm font-semibold"
              >
                Mentora Product Walkthrough
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close walkthrough video"
                className="cursor-pointer rounded-md p-1.5 transition-opacity hover:opacity-75"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <video
                controls
                preload="metadata"
                poster="/landing/AdminDashboard.webp"
                src="/mentora-demo.mp4"
                className="h-full w-full object-contain"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
