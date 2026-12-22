"use client";

import React, { useState } from "react";
import { MotionConfig } from "framer-motion";
import { Navbar } from "./components/landing/Navbar";
import { HeroSection } from "./components/landing/HeroSection";
import {
  HowItWorksSection,
  ProblemSection,
} from "./components/landing/ProblemAndWorkflow";
import { ProductShowcase } from "./components/landing/ProductShowcase";
import {
  CoreFeaturesSection,
  RolesSection,
} from "./components/landing/RolesAndFeatures";
import {
  FaqSection,
  FinalCtaSection,
  Footer,
  VideoModal,
} from "./components/landing/FaqAndCta";
import { PricingComparison } from "./components/landing/PricingComparison";
import type { SubscriptionPlanDTO } from "./lib/planSchema";

export default function LandingPageClient({
  plans = [],
}: {
  plans?: SubscriptionPlanDTO[];
}) {
  const [videoOpen, setVideoOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }

    const anchor = (e.target as HTMLElement).closest("a");
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href) return;

    // Scroll to section anchors without polluting browser history with #hash.
    if (href.startsWith("#") && href.length > 1) {
      const target = document.getElementById(href.slice(1));
      if (target) {
        e.preventDefault();
        const prefersReduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        target.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
        });
        if (window.location.hash) {
          window.history.replaceState(
            null,
            "",
            `${window.location.pathname}${window.location.search}`,
          );
        }
      }
      return;
    }

    // Clear any existing #hash before leaving for /login or /register so Back lands on "/".
    if ((href === "/login" || href === "/register") && window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        onClick={handleLinkClick}
        className="mentora-landing min-h-screen scroll-smooth"
      >
        <Navbar />
        <main>
          <HeroSection />
          <ProblemSection />
          <ProductShowcase />
          <HowItWorksSection />
          <RolesSection />
          <CoreFeaturesSection />
          <PricingComparison plans={plans} />
          <FaqSection />
          <FinalCtaSection onOpenVideo={() => setVideoOpen(true)} />
        </main>
        <Footer onOpenVideo={() => setVideoOpen(true)} />
        <VideoModal open={videoOpen} onClose={() => setVideoOpen(false)} />
      </div>
    </MotionConfig>
  );
}
