"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { NAV_LINKS } from "./data";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-50 border-b"
      style={{
        backgroundColor: "color-mix(in oklch, var(--m-paper) 94%, transparent)",
        borderColor: "var(--m-rule)",
        backdropFilter: "blur(8px)",
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-8 lg:gap-10">
          <Link
            href="/"
            className="flex shrink-0 items-center rounded-sm"
            aria-label="Mentora home"
          >
            <Image
              src="/Mentora.webp"
              alt="Mentora"
              width={144}
              height={38}
              priority
              unoptimized
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="whitespace-nowrap text-sm font-medium transition-colors hover:opacity-75"
                style={{ color: "var(--m-ink-2)" }}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors hover:opacity-70"
            style={{ color: "var(--m-ink)" }}
          >
            Login
          </Link>
          <a href="#book-demo" className="m-btn-primary">
            Book a Demo
          </a>
        </div>

        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="m-btn-secondary !min-h-[42px] !px-2.5"
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav"
          className="border-t px-5 py-4 md:hidden"
          style={{
            backgroundColor: "var(--m-paper)",
            borderColor: "var(--m-rule)",
          }}
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-2.5 text-[15px] font-medium transition-colors"
                style={{ color: "var(--m-ink)" }}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div
            className="mt-3 flex flex-col gap-2.5 border-t pt-3 sm:flex-row"
            style={{ borderColor: "var(--m-rule)" }}
          >
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="m-btn-secondary w-full"
            >
              Login
            </Link>
            <a
              href="#book-demo"
              onClick={() => setMobileOpen(false)}
              className="m-btn-primary w-full"
            >
              Book a Demo
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
