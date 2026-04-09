"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  canCreateDocument,
  canSendForReview,
  currentUsagePeriod,
} from "@/lib/features";
import type { DocumentType } from "@/lib/constants";

export async function createDocument(
  projectId: string,
  type: DocumentType,
  title?: string,
  description?: string,
  content?: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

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
  if (!gate.ok) throw new Error(gate.reason);

  const { data: doc, error } = await supabase
    .from("documents")
    .insert({
      project_id: projectId,
      user_id: user.id,
      type,
      title: title ?? "Untitled",
      description: description ?? "",
      content: content ?? "",
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  const nextCount = monthlyCount + 1;
  await supabase.from("usage_monthly").upsert(
    {
      user_id: user.id,
      period,
      document_count: nextCount,
    },
    { onConflict: "user_id,period" }
  );

  revalidatePath(`/projects/${projectId}`);
  return doc.id as string;
}

export async function updateDocument(
  documentId: string,
  fields: {
    title?: string;
    description?: string;
    content?: string;
    status?: string;
    approval_state?: string | null;
    cost_breakdown?: unknown;
  }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: doc, error } = await supabase
    .from("documents")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", documentId)
    .eq("user_id", user.id)
    .select("project_id")
    .single();

  if (error) throw new Error(error.message);
  revalidatePath(`/projects/${doc.project_id}`);
  revalidatePath(`/projects/${doc.project_id}/documents/${documentId}`);
}

export async function deleteDocument(documentId: string, projectId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase.from("documents").delete().eq("id", documentId).eq("user_id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath(`/projects/${projectId}`);
}

export async function sendForReview(documentId: string, emails: string[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const gate = canSendForReview(profile);
  if (!gate.ok) throw new Error(gate.reason);

  const { data: doc } = await supabase
    .from("documents")
    .select("id, project_id")
    .eq("id", documentId)
    .eq("user_id", user.id)
    .single();

  if (!doc) throw new Error("Document not found");

  const clean = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (clean.length === 0) throw new Error("Add at least one reviewer email");

  const expires = new Date();
  expires.setDate(expires.getDate() + 30);

  const rows = clean.map((reviewer_email) => ({
    document_id: documentId,
    reviewer_email,
    expires_at: expires.toISOString(),
  }));

  const { error } = await supabase.from("review_invitations").insert(rows);
  if (error) throw new Error(error.message);

  await supabase
    .from("documents")
    .update({
      status: "sent",
      approval_state: "pending",
    })
    .eq("id", documentId);

  revalidatePath(`/projects/${doc.project_id}/documents/${documentId}`);
}

export async function createChangeOrderFromSource(projectId: string, sourceDocumentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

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
  if (!gate.ok) throw new Error(gate.reason);

  const { data: source } = await supabase
    .from("documents")
    .select("title, description, content")
    .eq("id", sourceDocumentId)
    .eq("user_id", user.id)
    .single();

  if (!source) throw new Error("Source not found");

  const { data: doc, error } = await supabase
    .from("documents")
    .insert({
      project_id: projectId,
      user_id: user.id,
      type: "change_order",
      title: `CO from ${source.title}`,
      description: source.description ?? "",
      content: source.content ?? "",
      cost_breakdown: [],
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  await supabase.from("document_links").insert({
    source_document_id: sourceDocumentId,
    target_document_id: doc.id,
  });

  const nextCount = monthlyCount + 1;
  await supabase.from("usage_monthly").upsert(
    {
      user_id: user.id,
      period,
      document_count: nextCount,
    },
    { onConflict: "user_id,period" }
  );

  revalidatePath(`/projects/${projectId}`);
  return doc.id as string;
}

export async function addDocumentLink(sourceDocumentId: string, targetDocumentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase.from("document_links").insert({
    source_document_id: sourceDocumentId,
    target_document_id: targetDocumentId,
  });

  if (error) throw new Error(error.message);

  const { data: d } = await supabase.from("documents").select("project_id").eq("id", sourceDocumentId).single();
  if (d) revalidatePath(`/projects/${d.project_id}/documents/${sourceDocumentId}`);
}
