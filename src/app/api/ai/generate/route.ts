import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canCreateDocument, currentUsagePeriod } from "@/lib/features";
import { generateConstructionDocument } from "@/lib/ai";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();

  const period = currentUsagePeriod();
  const { data: usageRow } = await supabase
    .from("usage_monthly")
    .select("document_count")
    .eq("user_id", user.id)
    .eq("period", period)
    .maybeSingle();

  const monthlyCount = usageRow?.document_count ?? 0;
  const gate = canCreateDocument(profile, monthlyCount);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.reason }, { status: 403 });
  }

  let body: { docType: string; prompt: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.prompt?.trim()) {
    return NextResponse.json({ error: "Prompt required" }, { status: 400 });
  }

  try {
    const result = await generateConstructionDocument(body.docType ?? "document", body.prompt);
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "AI generation failed" }, { status: 500 });
  }
}
