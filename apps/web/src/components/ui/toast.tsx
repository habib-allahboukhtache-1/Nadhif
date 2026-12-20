"use client";

import { Toaster as SonnerToaster, toast } from "sonner";

export { toast };

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      toastOptions={{
        classNames: {
          toast:
            "glass-3 !rounded-xl !border-[var(--glass-border)] !text-foreground !font-sans !shadow-xl",
          description: "!text-foreground-muted",
          actionButton: "!bg-accent !text-accent-foreground !rounded-full",
          cancelButton: "!bg-[var(--glass-1-bg)] !text-foreground-secondary !rounded-full",
        },
      }}
    />
  );
}
