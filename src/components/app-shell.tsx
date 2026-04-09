import Link from "next/link";
import { HardHat, LayoutDashboard, Settings, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserMenu } from "@/components/user-menu";

type ShellProps = {
  children: React.ReactNode;
  email: string | null;
  plan: string;
  subscriptionStatus: string;
};

export function AppShell({ children, email, plan, subscriptionStatus }: ShellProps) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background">
      <aside className="border-b md:border-b-0 md:border-r border-border bg-card md:w-56 shrink-0 flex md:flex-col">
        <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <HardHat className="size-5" />
          </div>
          <div>
            <p className="font-semibold tracking-tight leading-none">BuildSwift</p>
            <p className="text-xs text-muted-foreground mt-0.5">Construction docs</p>
          </div>
        </div>
        <nav className="flex md:flex-col gap-1 p-2 overflow-x-auto md:overflow-visible">
          <Button variant="ghost" className="justify-start gap-2 shrink-0" asChild>
            <Link href="/">
              <LayoutDashboard className="size-4" />
              Dashboard
            </Link>
          </Button>
          <Button variant="ghost" className="justify-start gap-2 shrink-0" asChild>
            <Link href="/pricing">
              <CreditCard className="size-4" />
              Pricing
            </Link>
          </Button>
          <Button variant="ghost" className="justify-start gap-2 shrink-0" asChild>
            <Link href="/settings/billing">
              <CreditCard className="size-4" />
              Billing
            </Link>
          </Button>
          <Button variant="ghost" className="justify-start gap-2 shrink-0" asChild>
            <Link href="/settings/account">
              <Settings className="size-4" />
              Account
            </Link>
          </Button>
        </nav>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-border flex items-center justify-end px-4 gap-3 bg-card/30 backdrop-blur-sm">
          <Badge variant={plan === "pro" ? "default" : "secondary"} className="font-normal">
            {plan === "pro" ? "Pro" : "Free"}
          </Badge>
          {subscriptionStatus === "past_due" ? (
            <Badge variant="destructive" className="font-normal">
              Past due
            </Badge>
          ) : null}
          <UserMenu email={email} />
        </header>
        <main className="flex-1 p-6 md:p-10 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
