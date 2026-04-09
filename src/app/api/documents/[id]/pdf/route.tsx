import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canExportPdf } from "@/lib/features";
import { BuildSwiftDocumentPdf } from "@/lib/pdf/document-pdf";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const gate = canExportPdf(profile);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.reason }, { status: 403 });
  }

  const { data: doc, error } = await supabase
    .from("documents")
    .select("id, title, description, content, type, cost_breakdown")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: linkRows } = await supabase
    .from("document_links")
    .select("target_document_id")
    .eq("source_document_id", id);

  const targetIds = (linkRows ?? []).map((r) => r.target_document_id);
  let linkedRefs: string[] = [];
  if (targetIds.length > 0) {
    const { data: targets } = await supabase
      .from("documents")
      .select("id, title, type")
      .in("id", targetIds);
    linkedRefs = targets?.map((t) => `${t.type}: ${t.title}`) ?? [];
  }

  const { data: invitations } = await supabase
    .from("review_invitations")
    .select("id, reviewer_email")
    .eq("document_id", id);

  const invIds = (invitations ?? []).map((i) => i.id);
  const emailByInv = new Map((invitations ?? []).map((i) => [i.id, i.reviewer_email]));

  let signatureBlock: string | undefined;
  if (invIds.length > 0) {
    const { data: reviews } = await supabase
      .from("document_reviews")
      .select("invitation_id, decision, notes, signature_name, responded_at")
      .in("invitation_id", invIds);

    if (reviews && reviews.length > 0) {
      signatureBlock = reviews
        .map((r) => {
          const em = emailByInv.get(r.invitation_id) ?? "?";
          return `${em} — ${r.decision}\nName: ${r.signature_name}\n${r.notes ? `Notes: ${r.notes}\n` : ""}${r.responded_at ? `At: ${r.responded_at}\n` : ""}`;
        })
        .join("\n---\n");
    }
  }

  const admin = createAdminClient();
  let logoDataUrl: string | null = null;
  if (profile?.logo_url && !profile.logo_url.startsWith("http")) {
    const { data: signed } = await admin.storage.from("logos").createSignedUrl(profile.logo_url, 120);
    if (signed?.signedUrl) {
      try {
        const imgRes = await fetch(signed.signedUrl);
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const ct = imgRes.headers.get("content-type") ?? "image/png";
        logoDataUrl = `data:${ct};base64,${buf.toString("base64")}`;
      } catch {
        logoDataUrl = null;
      }
    }
  }

  const cost = doc.cost_breakdown as { label?: string; amount?: string }[] | null;
  const costLines =
    Array.isArray(cost) && cost.length > 0
      ? cost.map((c) => ({
          label: String(c.label ?? ""),
          amount: String(c.amount ?? ""),
        }))
      : undefined;

  const el = (
    <BuildSwiftDocumentPdf
      companyName={profile?.company_name ?? null}
      logoDataUrl={logoDataUrl}
      docTitle={doc.title}
      docType={doc.type}
      description={doc.description}
      content={doc.content}
      costLines={costLines}
      linkedRefs={linkedRefs.length ? linkedRefs : undefined}
      signatureBlock={signatureBlock}
    />
  );

  const buffer = await renderToBuffer(el);

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.title || "document")}.pdf"`,
    },
  });
}
