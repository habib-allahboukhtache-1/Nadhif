"use client";

import { useEffect } from "react";

/**
 * Cheap animated aurora mesh. Runs purely on CSS transforms, pauses when the
 * tab is hidden, and is disabled entirely under prefers-reduced-motion.
 */
export function AuroraBackground() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      if (document.visibilityState === "hidden") {
        root.dataset.tabHidden = "true";
      } else {
        delete root.dataset.tabHidden;
      }
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      delete root.dataset.tabHidden;
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="aurora-blob-a absolute -top-[30%] start-[-15%] size-[75vmax] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, var(--aurora-1) 0%, transparent 62%)" }}
      />
      <div
        className="aurora-blob-b absolute top-[20%] end-[-20%] size-[65vmax] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, var(--aurora-2) 0%, transparent 64%)" }}
      />
      <div
        className="absolute bottom-[-25%] start-[25%] size-[55vmax] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, var(--aurora-3) 0%, transparent 66%)" }}
      />
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--border-subtle) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
        }}
      />
    </div>
  );
}
