"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Wraps a CTA with a subtle magnetic pull toward the pointer.
 * Implemented with a CSS transform (no animation library) so the landing page
 * stays lightweight; respects prefers-reduced-motion.
 */
export function MagneticCta({
  children,
  className,
  strength = 0.22,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = React.useRef<HTMLDivElement>(null);

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - (rect.left + rect.width / 2)) * strength;
    const y = (event.clientY - (rect.top + rect.height / 2)) * strength;
    node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  function reset() {
    if (ref.current) ref.current.style.transform = "";
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      onBlur={reset}
      className={cn("inline-block transition-transform duration-200 ease-out", className)}
    >
      {children}
    </div>
  );
}
