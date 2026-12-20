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

export default function LandingPageClient() {
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="mentora-landing min-h-screen scroll-smooth">
        <Navbar />
        <main>
          <HeroSection />
          <ProblemSection />
          <ProductShowcase />
          <HowItWorksSection />
          <RolesSection />
          <CoreFeaturesSection />
          <FaqSection />
          <FinalCtaSection onOpenVideo={() => setVideoOpen(true)} />
        </main>
        <Footer onOpenVideo={() => setVideoOpen(true)} />
        <VideoModal open={videoOpen} onClose={() => setVideoOpen(false)} />
      </div>
    </MotionConfig>
  );
}
