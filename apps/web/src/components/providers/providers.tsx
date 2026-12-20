"use client";

import { ThemeProvider } from "next-themes";
import dynamic from "next/dynamic";

// Sonner is only needed once a toast is requested: hydrate it off the critical path.
const Toaster = dynamic(() => import("@/components/ui/toast").then((mod) => mod.Toaster), {
  ssr: false,
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
      {children}
      <Toaster />
    </ThemeProvider>
  );
}
