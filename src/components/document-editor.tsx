"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles, FileDown, Link2, Plus, Trash2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateDocument, createChangeOrderFromSource } from "@/actions/documents";
import type { DocumentType } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { SendReviewDialog } from "@/components/send-review-dialog";
import { MissingScopeDialog } from "@/components/missing-scope-dialog";

export type AttachmentRow = {
  id: string;
  filename: string;
  storage_path: string;
};

export type LinkedDoc = { id: string; title: string; type: string };

type CostLine = { label: string; amount: string };

type Props = {
  projectId: string;
  documentId: string;
  initialTitle: string;
  initialDescription: string;
  initialContent: string;
  docType: DocumentType;
  status: string;
  approvalState: string | null;
  costBreakdown: CostLine[] | null;
  attachments: AttachmentRow[];
  linkedDocuments: LinkedDoc[];
  flags: {
    canSendReview: boolean;
    canExportPdf: boolean;
    canMissingScope: boolean;
    sendReviewReason?: string;
    exportPdfReason?: string;
    missingScopeReason?: string;
  };
};

export function DocumentEditor(props: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(props.initialTitle);
  const [description, setDescription] = useState(props.initialDescription);
  const [content, setContent] = useState(props.initialContent);
  const [costLines, setCostLines] = useState<CostLine[]>(
    props.costBreakdown?.length ? props.costBreakdown : [{ label: "", amount: "" }]
  );
  const [saving, setSaving] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [coLoading, setCoLoading] = useState(false);

  const isCo = props.docType === "change_order";
  const canLinkCo = props.docType === "rfi" || props.docType === "submittal";

  const costJson = useMemo(() => {
    const lines = costLines.filter((l) => l.label.trim() || l.amount.trim());
    return lines.length ? lines : null;
  }, [costLines]);

  async function save(partial?: { status?: string; approval_state?: string | null }) {
    setSaving(true);
    try {
      await updateDocument(props.documentId, {
        title,
        description,
        content,
        cost_breakdown: isCo ? costJson : undefined,
        ...partial,
      });
      toast({ title: "Saved" });
      router.refresh();
    } catch (e) {
      toast({
        title: "Save failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function runAiGenerate() {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docType: props.docType, prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setTitle(data.title);
      setDescription(data.description);
      setContent(data.content);
      setAiOpen(false);
      setAiPrompt("");
      toast({ title: "Draft generated", description: "Review and edit, then save." });
    } catch (e) {
      toast({
        title: "Generation failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function exportPdf() {
    if (!props.flags.canExportPdf) {
      toast({
        title: "PDF export",
        description: props.flags.exportPdfReason,
        variant: "destructive",
      });
      return;
    }
    window.open(`/api/documents/${props.documentId}/pdf`, "_blank");
  }

  async function createCo() {
    setCoLoading(true);
    try {
      const id = await createChangeOrderFromSource(props.projectId, props.documentId);
      toast({ title: "Change order created" });
      router.push(`/projects/${props.projectId}/documents/${id}`);
    } catch (e) {
      toast({
        title: "Could not create change order",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setCoLoading(false);
    }
  }

  async function uploadAttachment(file: File) {
    const supabase = createClient();
    const path = `${props.documentId}/${file.name}`;
    const { error: upErr } = await supabase.storage.from("attachments").upload(path, file, {
      upsert: true,
    });
    if (upErr) {
      toast({ title: "Upload failed", description: upErr.message, variant: "destructive" });
      return;
    }
    const { error: dbErr } = await supabase.from("document_attachments").insert({
      document_id: props.documentId,
      storage_path: path,
      filename: file.name,
      mime_type: file.type || null,
    });
    if (dbErr) {
      toast({ title: "Record failed", description: dbErr.message, variant: "destructive" });
      return;
    }
    toast({ title: "File attached" });
    router.refresh();
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground" asChild>
            <Link href={`/projects/${props.projectId}`}>
              <ArrowLeft className="size-4" />
              Back to project
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{props.docType.replace("_", " ")}</Badge>
            <Badge variant="secondary">{props.status}</Badge>
            {props.approvalState ? (
              <Badge variant="muted">{props.approvalState}</Badge>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={aiOpen} onOpenChange={setAiOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm">
                <Sparkles className="size-4" />
                Generate with AI
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>AI document draft</DialogTitle>
                <DialogDescription>
                  Describe what you need. You can edit everything after generation.
                </DialogDescription>
              </DialogHeader>
              <Textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="E.g. RFI about waterproofing detail at grid C4, referencing drawing A-701…"
                rows={5}
                className="resize-none"
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAiOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={runAiGenerate} disabled={aiLoading || !aiPrompt.trim()}>
                  {aiLoading ? <Loader2 className="size-4 animate-spin" /> : null}
                  Generate
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <MissingScopeDialog
            docType={props.docType}
            content={content}
            canUse={props.flags.canMissingScope}
            reason={props.flags.missingScopeReason}
            onApplySuggestion={(text) => setContent((c) => (c ? `${c}\n\n${text}` : text))}
          />

          <SendReviewDialog
            documentId={props.documentId}
            canSend={props.flags.canSendReview}
            reason={props.flags.sendReviewReason}
          />

          <Button variant="outline" size="sm" onClick={() => save()}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            Save
          </Button>
          <Button variant="default" size="sm" onClick={exportPdf}>
            <FileDown className="size-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 text-lg font-medium"
          />
        </div>
        <div>
          <Label htmlFor="description">Summary / description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 min-h-[72px]"
          />
        </div>
        <div>
          <Label htmlFor="content">Document body</Label>
          <Textarea
            id="content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="mt-1.5 min-h-[280px] font-mono text-sm leading-relaxed"
          />
        </div>
      </div>

      {isCo ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cost breakdown</CardTitle>
            <CardDescription>Line items for this change order (shown on PDF export).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {costLines.map((line, i) => (
              <div key={i} className="flex gap-2 items-end">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    value={line.label}
                    onChange={(e) => {
                      const next = [...costLines];
                      next[i] = { ...next[i], label: e.target.value };
                      setCostLines(next);
                    }}
                    placeholder="Labor — demo"
                  />
                </div>
                <div className="w-36 space-y-1">
                  <Label className="text-xs">Amount</Label>
                  <Input
                    value={line.amount}
                    onChange={(e) => {
                      const next = [...costLines];
                      next[i] = { ...next[i], amount: e.target.value };
                      setCostLines(next);
                    }}
                    placeholder="$0.00"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  onClick={() => setCostLines(costLines.filter((_, j) => j !== i))}
                  disabled={costLines.length <= 1}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCostLines([...costLines, { label: "", amount: "" }])}
            >
              <Plus className="size-4" />
              Add line
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {props.docType === "submittal" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attachments</CardTitle>
            <CardDescription>Upload supporting files (datasheets, cutsheets).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadAttachment(f);
                e.target.value = "";
              }}
            />
            {props.attachments.length ? (
              <ul className="text-sm text-muted-foreground space-y-1">
                {props.attachments.map((a) => (
                  <li key={a.id}>{a.filename}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No files yet.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {canLinkCo ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Link2 className="size-4" />
              Linked change orders
            </CardTitle>
            <CardDescription>Create a change order linked to this document.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={createCo} disabled={coLoading}>
              {coLoading ? <Loader2 className="size-4 animate-spin" /> : null}
              Create change order from this document
            </Button>
            {props.linkedDocuments.length ? (
              <ul className="text-sm space-y-1">
                {props.linkedDocuments.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/projects/${props.projectId}/documents/${l.id}`}
                      className="text-primary hover:underline"
                    >
                      {l.type}: {l.title}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No linked COs yet.</p>
            )}
          </CardContent>
        </Card>
      ) : props.linkedDocuments.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Linked documents</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="text-sm space-y-1">
              {props.linkedDocuments.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/projects/${props.projectId}/documents/${l.id}`}
                    className="text-primary hover:underline"
                  >
                    {l.type}: {l.title}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Separator />
      <p className="text-xs text-muted-foreground">
        Draft → Sent → Final. Sending for review sets status to <strong>sent</strong> and emails are
        shared via secure links from the review dialog.
      </p>
    </div>
  );
}
