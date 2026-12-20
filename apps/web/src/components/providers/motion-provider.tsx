"use client";

import { LazyMotion, MotionConfig } from "motion/react";

// Load the animation feature bundle after hydration; `m` components render
// their final layout immediately and animate once the bundle arrives.
const loadFeatures = () => import("motion/react").then((mod) => mod.domAnimation);

/**
 * Scoped Motion provider: only pages that use `m` components (detail, report
 * wizard, design system) pay for the animation runtime.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures}>{children}</LazyMotion>
    </MotionConfig>
  );
}
