"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";

const NAV_DROPDOWNS = [
  {
    label: "Product",
    items: [
      { label: "Features Showcase", href: "#features", desc: "Bento overview of every Mentora module" },
      { label: "AI Capabilities", href: "#ai-capabilities", desc: "Voice check-in, tone polish & AI admin" },
      { label: "Interactive Product Tour", href: "#product-tour", desc: "Explore Admin, Mentor & Student views" },
    ],
  },
  {
    label: "Solutions",
    items: [
      { label: "Colleges", href: "#how-it-works", desc: "Launch across your campus in 5 steps" },
      { label: "Universities & Institutes", href: "#features", desc: "Multi-institute & degree configuration" },
      { label: "Academic Departments", href: "#reports", desc: "NAAC / NBA dossiers & HOD audits" },
    ],
  },
  {
    label: "Resources",
    items: [
      { label: "Sample Reports", href: "#reports", desc: "Student dossiers & attendance summaries" },
      { label: "Time-Saving Calculator", href: "#calculator", desc: "Estimate faculty documentation hours saved" },
      { label: "FAQs & Documentation", href: "#faqs", desc: "Common setup, security & ERP questions" },
    ],
  },
];

export function LandingNavbar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="w-full sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center shrink-0">
          <Image
            src="/Mentora.png"
            alt="Mentora"
            width={180}
            height={48}
            unoptimized
            className="h-10 sm:h-11 w-auto object-contain"
          />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_DROPDOWNS.map((group) => (
            <div
              key={group.label}
              className="relative"
              onMouseEnter={() => setOpenMenu(group.label)}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenMenu(openMenu === group.label ? null : group.label)
                }
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-semibold text-[#0B2239] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {group.label}
                <ChevronDown className="size-3.5 text-slate-500" />
              </button>

              {openMenu === group.label && (
                <div className="absolute left-0 top-full pt-2 w-72 z-50">
                  <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    {group.items.map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="block rounded-xl px-3.5 py-2.5 hover:bg-amber-50/80 transition-colors"
                      >
                        <div className="text-sm font-bold text-[#0B2239]">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.desc}
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          <a
            href="#pricing"
            className="px-3.5 py-2 rounded-lg text-sm font-semibold text-[#0B2239] hover:bg-slate-100 transition-colors"
          >
            Pricing
          </a>
          <a
            href="#security"
            className="px-3.5 py-2 rounded-lg text-sm font-semibold text-[#0B2239] hover:bg-slate-100 transition-colors"
          >
            About Us
          </a>
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <Link href="/login">
            <Button
              variant="outline"
              className="h-10 rounded-full px-5 text-sm font-semibold border-slate-300 text-[#0B2239] bg-white hover:bg-slate-100"
            >
              Login
            </Button>
          </Link>
          <a href="#book-demo">
            <Button className="h-10 rounded-full px-6 text-sm font-bold bg-amber-400 text-[#0B2239] hover:bg-amber-300 shadow-xs">
              Book a Demo
            </Button>
          </a>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
          className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0B2239]"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-4">
          {NAV_DROPDOWNS.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
              <div className="grid grid-cols-1 gap-1 pl-2">
                {group.items.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="py-1.5 text-sm font-semibold text-[#0B2239] hover:text-amber-600"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
            <a
              href="#pricing"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-sm font-semibold text-[#0B2239]"
            >
              Pricing
            </a>
            <a
              href="#security"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-sm font-semibold text-[#0B2239]"
            >
              About Us
            </a>
          </div>
          <div className="flex gap-3 pt-2">
            <Link href="/login" className="flex-1">
              <Button variant="outline" className="w-full rounded-full">
                Login
              </Button>
            </Link>
            <a href="#book-demo" onClick={() => setMobileOpen(false)} className="flex-1">
              <Button className="w-full rounded-full bg-amber-400 text-[#0B2239] hover:bg-amber-300 font-bold">
                Book a Demo
              </Button>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
