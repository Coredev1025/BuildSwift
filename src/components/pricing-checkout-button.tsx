"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export function PricingCheckoutButton({ className }: { className?: string }) {
  const [loading, setLoading] = useState(false);

  async function go() {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Checkout failed");
      if (data.url) {
        window.location.href = data.url as string;
        return;
      }
      throw new Error("No checkout URL");
    } catch (e) {
      toast({
        title: "Checkout unavailable",
        description: e instanceof Error ? e.message : "Configure Stripe keys and price ID.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button className={className} onClick={go} disabled={loading}>
      {loading ? "Redirecting…" : "Upgrade with Stripe"}
    </Button>
  );
}
