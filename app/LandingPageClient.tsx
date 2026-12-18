"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { LandingNavbar } from "@/app/components/landing/LandingNavbar";
import { LandingHero } from "@/app/components/landing/LandingHero";
import { ProductTourSection } from "@/app/components/landing/ProductTourSection";
import { AiCapabilitiesSection } from "@/app/components/landing/AiCapabilitiesSection";
import { HowItWorksAndBento } from "@/app/components/landing/HowItWorksAndBento";
import { MultilingualAndCalculator } from "@/app/components/landing/MultilingualAndCalculator";
import { ReportsSecurityPricingFaq } from "@/app/components/landing/ReportsSecurityPricingFaq";

export default function LandingPageClient({
  stats: _stats,
}: {
  stats: {
    mentors: number;
    sessions: number;
    universities: number;
    satisfaction: number;
  };
}) {
  void _stats;
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="bg-white text-[#0B2239] font-sans overflow-x-hidden min-h-screen flex flex-col selection:bg-amber-300 selection:text-[#0B2239] scroll-smooth">
      <LandingNavbar />

      {showScrollTop && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={scrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-40 size-11 rounded-full bg-[#0B2239] hover:bg-[#143557] text-white shadow-xl flex items-center justify-center transition-colors cursor-pointer"
        >
          <ArrowUp className="size-4" />
        </motion.button>
      )}

      <main className="flex-grow">
        <LandingHero />
        <ProductTourSection />
        <AiCapabilitiesSection />
        <HowItWorksAndBento />
        <MultilingualAndCalculator />
        <ReportsSecurityPricingFaq />
      </main>
    </div>
  );
}
