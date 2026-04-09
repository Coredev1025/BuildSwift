import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { currentUsagePeriod } from "@/lib/features";
import { FREE_MONTHLY_DOCUMENT_LIMIT } from "@/lib/constants";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BillingPortalButton } from "@/components/billing-portal-button";
import { PricingCheckoutButton } from "@/components/pricing-checkout-button";

export default async function BillingSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user!.id).single();

  const period = currentUsagePeriod();
  const { data: usage } = await supabase
    .from("usage_monthly")
    .select("document_count")
    .eq("user_id", user!.id)
    .eq("period", period)
    .maybeSingle();

  const count = usage?.document_count ?? 0;

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Billing</h1>
        <p className="text-muted-foreground mt-2">Manage your plan and Stripe subscription.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg">Current plan</CardTitle>
            <Badge variant={profile?.plan === "pro" ? "default" : "secondary"}>
              {profile?.plan === "pro" ? "Pro" : "Free"}
            </Badge>
          </div>
          <CardDescription>
            {profile?.subscription_status === "past_due"
              ? "Payment failed — update your card to restore Pro features."
              : null}
            {profile?.current_period_end && profile.plan === "pro" ? (
              <span className="block mt-1">
                Current period ends{" "}
                {new Date(profile.current_period_end).toLocaleDateString(undefined, {
                  dateStyle: "long",
                })}
              </span>
            ) : null}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm">
            <p className="font-medium">Document usage this month</p>
            <p className="text-muted-foreground mt-1">
              {profile?.plan === "pro" ? (
                "Unlimited on Pro."
              ) : (
                <>
                  {count} / {FREE_MONTHLY_DOCUMENT_LIMIT} documents used ({period})
                </>
              )}
            </p>
          </div>
          {profile?.plan === "pro" && profile.stripe_customer_id ? (
            <BillingPortalButton />
          ) : profile?.plan !== "pro" ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <PricingCheckoutButton />
              <Button variant="outline" asChild>
                <Link href="/pricing">Compare plans</Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Pro is active. Configure Stripe customer portal when{" "}
              <code className="text-xs">stripe_customer_id</code> is set on your profile.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
