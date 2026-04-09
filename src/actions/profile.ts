"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateBranding(companyName: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase
    .from("profiles")
    .update({ company_name: companyName.trim() || null })
    .eq("id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/settings/account");
}

export async function setLogoPath(path: string | null) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase.from("profiles").update({ logo_url: path }).eq("id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/settings/account");
}
