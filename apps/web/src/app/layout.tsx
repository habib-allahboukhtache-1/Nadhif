import type { ReactNode } from "react";

/**
 * Root layout intentionally just passes children through. The real document
 * shell (html/body with locale-aware lang & dir) lives in app/[locale]/layout.tsx,
 * which is the pattern recommended by next-intl for App Router + locale segments.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
