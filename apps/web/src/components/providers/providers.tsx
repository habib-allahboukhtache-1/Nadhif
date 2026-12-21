"use client";

import { ThemeProvider } from "next-themes";
import dynamic from "next/dynamic";
import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { RealtimeBridge } from "@/lib/data/realtime";

// Sonner is only needed once a toast is requested: hydrate it off the critical path.
const Toaster = dynamic(() => import("@/components/ui/toast").then((mod) => mod.Toaster), {
  ssr: false,
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
      <QueryProvider>
        <AuthProvider>
          <RealtimeBridge />
          {children}
        </AuthProvider>
      </QueryProvider>
      <Toaster />
    </ThemeProvider>
  );
}
