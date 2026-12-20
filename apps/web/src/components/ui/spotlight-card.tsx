"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: 1 | 2 | 3;
}

/**
 * Glass card that tracks the pointer and reveals a soft radial sheen.
 * Uses CSS custom properties so the visual update stays on the compositor.
 */
export function SpotlightCard({
  className,
  elevation = 1,
  children,
  ...props
}: SpotlightCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    node.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={cn(
        elevation === 1 && "glass-1",
        elevation === 2 && "glass-2",
        elevation === 3 && "glass-3",
        "glass-grain glass-spotlight rounded-xl",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
