import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountBrandingForm } from "@/components/account-branding-form";

export default async function AccountSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user!.id).single();

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
        <p className="text-muted-foreground mt-2">Branding appears on exported PDFs and headers.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Company branding</CardTitle>
          <CardDescription>Company name and logo for Pro PDF exports.</CardDescription>
        </CardHeader>
        <CardContent>
          <AccountBrandingForm
            userId={user!.id}
            initialCompanyName={profile?.company_name ?? ""}
            logoPath={profile?.logo_url ?? null}
          />
        </CardContent>
      </Card>
    </div>
  );
}
