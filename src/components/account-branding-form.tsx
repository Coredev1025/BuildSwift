"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateBranding, setLogoPath } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";

type Props = {
  userId: string;
  initialCompanyName: string;
  logoPath: string | null;
};

export function AccountBrandingForm({ userId, initialCompanyName, logoPath }: Props) {
  const router = useRouter();
  const [companyName, setCompanyName] = useState(initialCompanyName);
  const [loading, setLoading] = useState(false);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await updateBranding(companyName);
      toast({ title: "Company name saved" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  async function onLogo(file: File | null) {
    if (!file) return;
    setLoading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${userId}/logo.${ext}`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage.from("logos").upload(path, file, {
        upsert: true,
      });
      if (upErr) throw new Error(upErr.message);
      await setLogoPath(path);
      toast({ title: "Logo updated" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Logo upload failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveName} className="space-y-3">
        <div>
          <Label htmlFor="company">Company name</Label>
          <Input
            id="company"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Acme Construction LLC"
            className="mt-1.5"
          />
        </div>
        <Button type="submit" disabled={loading}>
          Save name
        </Button>
      </form>
      <div className="space-y-2">
        <Label>Logo</Label>
        <Input type="file" accept="image/*" disabled={loading} onChange={(e) => onLogo(e.target.files?.[0] ?? null)} />
        {logoPath ? (
          <p className="text-xs text-muted-foreground">Stored at: {logoPath}</p>
        ) : (
          <p className="text-xs text-muted-foreground">PNG or SVG recommended.</p>
        )}
      </div>
    </div>
  );
}
