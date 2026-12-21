"use client";

import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface WasteClass {
  slug: string;
  label_en: string;
  label_fr: string;
  label_ar: string;
  hazardous: boolean;
  estimated_weight_kg: number;
}

/** Reference table is publicly readable (RLS select policy). */
export function useWasteClasses() {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  return useQuery({
    queryKey: ["nadhif", "waste-classes"],
    enabled: Boolean(supabase),
    staleTime: Infinity,
    queryFn: async (): Promise<WasteClass[]> => {
      const { data, error } = await supabase!
        .from("waste_classes")
        .select("slug,label_en,label_fr,label_ar,hazardous,estimated_weight_kg")
        .order("slug");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function localizedClassLabel(
  wasteClass: WasteClass | undefined,
  locale: string,
  fallback: string,
): string {
  if (!wasteClass) return fallback;
  if (locale === "fr") return wasteClass.label_fr;
  if (locale === "ar") return wasteClass.label_ar;
  return wasteClass.label_en;
}
