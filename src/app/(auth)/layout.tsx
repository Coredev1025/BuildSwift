import Link from "next/link";
import { HardHat } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-background to-muted/40">
      <Link
        href="/login"
        className="flex items-center gap-2 mb-10 text-foreground hover:opacity-90 transition-opacity"
      >
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <HardHat className="size-6" />
        </div>
        <span className="text-xl font-semibold tracking-tight">BuildSwift</span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
