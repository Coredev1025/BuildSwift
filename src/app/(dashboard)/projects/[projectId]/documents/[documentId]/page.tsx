import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canSendForReview, canExportPdf, canUseMissingScopeAi } from "@/lib/features";
import { DocumentEditor } from "@/components/document-editor";
import type { DocumentType } from "@/lib/constants";

type PageProps = { params: Promise<{ projectId: string; documentId: string }> };

export default async function DocumentPage({ params }: PageProps) {
  const { projectId, documentId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!project) notFound();

  const { data: doc } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!doc) notFound();

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user!.id).single();

  const { data: attachments } = await supabase
    .from("document_attachments")
    .select("id, filename, storage_path")
    .eq("document_id", documentId);

  const { data: outLinks } = await supabase
    .from("document_links")
    .select("target_document_id")
    .eq("source_document_id", documentId);

  const { data: inLinks } = await supabase
    .from("document_links")
    .select("source_document_id")
    .eq("target_document_id", documentId);

  const linkIds = [
    ...(outLinks ?? []).map((r) => r.target_document_id),
    ...(inLinks ?? []).map((r) => r.source_document_id),
  ];
  const uniqueIds = [...new Set(linkIds)];

  let linkedDocuments: { id: string; title: string; type: string }[] = [];
  if (uniqueIds.length > 0) {
    const { data: targets } = await supabase
      .from("documents")
      .select("id, title, type")
      .in("id", uniqueIds);
    linkedDocuments = targets ?? [];
  }

  const sendG = canSendForReview(profile);
  const pdfG = canExportPdf(profile);
  const msG = canUseMissingScopeAi(profile);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  const { data: invitations } = await supabase
    .from("review_invitations")
    .select("token, reviewer_email, responded_at")
    .eq("document_id", documentId);

  const costBreakdown = Array.isArray(doc.cost_breakdown)
    ? (doc.cost_breakdown as { label?: string; amount?: string }[]).map((r) => ({
        label: String(r.label ?? ""),
        amount: String(r.amount ?? ""),
      }))
    : null;

  return (
    <div className="space-y-8">
      <DocumentEditor
        projectId={projectId}
        documentId={documentId}
        initialTitle={doc.title}
        initialDescription={doc.description}
        initialContent={doc.content}
        docType={doc.type as DocumentType}
        status={doc.status}
        approvalState={doc.approval_state}
        costBreakdown={costBreakdown}
        attachments={attachments ?? []}
        linkedDocuments={linkedDocuments}
        flags={{
          canSendReview: sendG.ok,
          canExportPdf: pdfG.ok,
          canMissingScope: msG.ok,
          sendReviewReason: sendG.ok ? undefined : sendG.reason,
          exportPdfReason: pdfG.ok ? undefined : pdfG.reason,
          missingScopeReason: msG.ok ? undefined : msG.reason,
        }}
      />

      {invitations && invitations.length > 0 ? (
        <div className="rounded-xl border bg-card p-6 max-w-4xl">
          <h2 className="text-sm font-semibold mb-3">Review links</h2>
          <p className="text-xs text-muted-foreground mb-4">
            Share each link only with the matching reviewer. Links are unique per recipient.
          </p>
          <ul className="space-y-3 text-sm">
            {invitations.map((inv) => (
              <li
                key={inv.token}
                className="flex flex-col gap-1 border-b border-border/60 pb-3 last:border-0 last:pb-0"
              >
                <span className="font-medium">{inv.reviewer_email}</span>
                {inv.responded_at ? (
                  <span className="text-xs text-muted-foreground">Responded</span>
                ) : (
                  <code className="text-xs bg-muted px-2 py-1 rounded break-all">
                    {appUrl ? `${appUrl}/review/${inv.token}` : `/review/${inv.token}`}
                  </code>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
