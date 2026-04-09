"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createProject(name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: user.id, name: name.trim() })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  revalidatePath("/");
  return data.id as string;
}

export async function deleteProject(projectId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase.from("projects").delete().eq("id", projectId).eq("user_id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/");
}
