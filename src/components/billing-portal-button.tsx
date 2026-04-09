"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export function BillingPortalButton() {
  const [loading, setLoading] = useState(false);

  async function openPortal() {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Portal failed");
      if (data.url) {
        window.location.href = data.url as string;
        return;
      }
      throw new Error("No portal URL");
    } catch (e) {
      toast({
        title: "Could not open billing portal",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="default" onClick={openPortal} disabled={loading}>
      {loading ? "Opening…" : "Manage subscription in Stripe"}
    </Button>
  );
}
