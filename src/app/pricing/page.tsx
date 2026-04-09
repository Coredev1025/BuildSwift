import Link from "next/link";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PricingCheckoutButton } from "@/components/pricing-checkout-button";

export default async function PricingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href={user ? "/" : "/login"} className="font-semibold tracking-tight">
            BuildSwift
          </Link>
          <div className="flex gap-2">
            {user ? (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/signup">Sign up</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-16 space-y-12">
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <Badge variant="secondary" className="font-normal">
            Simple pricing
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight">Ship RFIs and COs faster</h1>
          <p className="text-muted-foreground text-lg">
            AI drafting, missing-scope checks, multi-reviewer approvals, and branded PDFs — without a
            separate backend to maintain.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-stretch">
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle>Free</CardTitle>
              <CardDescription>For trying BuildSwift on real projects.</CardDescription>
              <p className="text-3xl font-semibold pt-2">
                $0<span className="text-base font-normal text-muted-foreground">/mo</span>
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                `${5} documents / month`,
                "Core editor & projects",
                "No multi-reviewer workflow",
                "No Missing Scope AI",
                "No branded PDF export",
              ].map((t) => (
                <div key={t} className="flex gap-2 text-sm">
                  <Check className="size-4 text-primary shrink-0 mt-0.5" />
                  <span>{t}</span>
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <Button variant="outline" className="w-full" asChild>
                <Link href={user ? "/" : "/signup"}>Get started</Link>
              </Button>
            </CardFooter>
          </Card>

          <Card className="border-primary/30 shadow-md ring-1 ring-primary/10 bg-card">
            <CardHeader>
              <div className="flex justify-between items-start gap-2">
                <CardTitle>Pro</CardTitle>
                <Badge>Popular</Badge>
              </div>
              <CardDescription>For teams that need approvals and exports.</CardDescription>
              <p className="text-3xl font-semibold pt-2">
                $39<span className="text-base font-normal text-muted-foreground">/mo</span>
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                "Unlimited documents",
                "Multi-reviewer parallel approvals",
                "Typed name + optional signature capture",
                "Missing Scope AI",
                "Branded PDF export",
              ].map((t) => (
                <div key={t} className="flex gap-2 text-sm">
                  <Check className="size-4 text-primary shrink-0 mt-0.5" />
                  <span>{t}</span>
                </div>
              ))}
            </CardContent>
            <CardFooter>
              {user ? (
                <PricingCheckoutButton className="w-full" />
              ) : (
                <Button className="w-full" asChild>
                  <Link href="/signup">Create account to upgrade</Link>
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      </main>
    </div>
  );
}
