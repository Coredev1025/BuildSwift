import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const admin = createAdminClient();

  const { data: invitation, error } = await admin
    .from("review_invitations")
    .select("id, reviewer_email, expires_at, responded_at, document_id")
    .eq("token", token)
    .maybeSingle();

  if (error || !invitation) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 404 });
  }

  if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
    return NextResponse.json({ error: "This review link has expired" }, { status: 410 });
  }

  const { data: doc, error: docErr } = await admin
    .from("documents")
    .select("id, title, description, content, type, status, approval_state")
    .eq("id", invitation.document_id)
    .maybeSingle();

  if (docErr || !doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const { data: existing } = await admin
    .from("document_reviews")
    .select("id")
    .eq("invitation_id", invitation.id)
    .maybeSingle();

  return NextResponse.json({
    reviewerEmail: invitation.reviewer_email,
    alreadyResponded: !!invitation.responded_at || !!existing,
    document: {
      id: doc.id,
      title: doc.title,
      description: doc.description,
      content: doc.content,
      type: doc.type,
      status: doc.status,
      approvalState: doc.approval_state,
    },
  });
}

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const admin = createAdminClient();

  const { data: invitation, error: invErr } = await admin
    .from("review_invitations")
    .select("id, document_id, reviewer_email, expires_at, responded_at")
    .eq("token", token)
    .maybeSingle();

  if (invErr || !invitation) {
    return NextResponse.json({ error: "Invalid link" }, { status: 404 });
  }

  if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
    return NextResponse.json({ error: "Expired" }, { status: 410 });
  }

  const { data: existing } = await admin
    .from("document_reviews")
    .select("id")
    .eq("invitation_id", invitation.id)
    .maybeSingle();

  if (existing || invitation.responded_at) {
    return NextResponse.json({ error: "Already submitted" }, { status: 400 });
  }

  let body: {
    decision: string;
    notes?: string;
    signature_name: string;
    signature_image_base64?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.signature_name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (body.decision !== "approved" && body.decision !== "rejected") {
    return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  }

  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? null;

  let signaturePath: string | null = null;
  if (body.signature_image_base64) {
    const raw = body.signature_image_base64.replace(/^data:image\/\w+;base64,/, "");
    const buf = Buffer.from(raw, "base64");
    const path = `${invitation.id}.png`;
    const { error: upErr } = await admin.storage.from("signatures").upload(path, buf, {
      contentType: "image/png",
      upsert: true,
    });
    if (!upErr) {
      signaturePath = path;
    }
  }

  const { error: revErr } = await admin.from("document_reviews").insert({
    invitation_id: invitation.id,
    decision: body.decision,
    notes: body.notes ?? "",
    signature_name: body.signature_name.trim(),
    signature_image_path: signaturePath,
    ip_address: ip,
  });

  if (revErr) {
    console.error(revErr);
    return NextResponse.json({ error: "Could not save review" }, { status: 500 });
  }

  await admin
    .from("review_invitations")
    .update({ responded_at: new Date().toISOString() })
    .eq("id", invitation.id);

  const { data: invitations } = await admin
    .from("review_invitations")
    .select("id, responded_at")
    .eq("document_id", invitation.document_id);

  const { data: reviews } = await admin
    .from("document_reviews")
    .select("decision, invitation_id")
    .in(
      "invitation_id",
      (invitations ?? []).map((i) => i.id)
    );

  const total = invitations?.length ?? 0;
  const responded = (invitations ?? []).filter((i) => i.responded_at).length;
  const allDone = total > 0 && responded === total;

  let approvalState: "pending" | "approved" | "rejected" = "pending";
  if (allDone) {
    const decisions = (reviews ?? []).map((r) => r.decision);
    if (decisions.some((d) => d === "rejected")) {
      approvalState = "rejected";
    } else {
      approvalState = "approved";
    }
    await admin
      .from("documents")
      .update({
        approval_state: approvalState,
        status: "final",
      })
      .eq("id", invitation.document_id);
  } else {
    await admin
      .from("documents")
      .update({ approval_state: "pending" })
      .eq("id", invitation.document_id);
  }

  return NextResponse.json({ ok: true, approvalState: allDone ? approvalState : "pending" });
}
