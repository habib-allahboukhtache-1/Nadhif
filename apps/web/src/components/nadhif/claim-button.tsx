"use client";

import { HeartHandshake, Check } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function ClaimButton({
  cta,
  claimed,
  toastTitle,
  toastBody,
}: {
  cta: string;
  claimed: string;
  toastTitle: string;
  toastBody: string;
}) {
  const [isClaimed, setIsClaimed] = React.useState(false);

  function claim() {
    if (isClaimed) return;
    setIsClaimed(true);
    toast.success(toastTitle, { description: toastBody });
  }

  return (
    <Button
      onClick={claim}
      variant={isClaimed ? "soft" : "primary"}
      aria-pressed={isClaimed}
      className="w-full"
    >
      {isClaimed ? <Check aria-hidden="true" /> : <HeartHandshake aria-hidden="true" />}
      {isClaimed ? claimed : cta}
    </Button>
  );
}
