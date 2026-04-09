"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

type Snapshot = {
  reviewerEmail: string;
  alreadyResponded: boolean;
  document: {
    id: string;
    title: string;
    description: string;
    content: string;
    type: string;
    status: string;
    approvalState: string | null;
  };
};

export default function ReviewPage() {
  const params = useParams();
  const token = params.token as string;
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [decision, setDecision] = useState<"approved" | "rejected" | "">("");
  const [notes, setNotes] = useState("");
  const [signatureName, setSignatureName] = useState("");
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/review/${token}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load");
        if (!cancelled) setSnap(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!decision || !signatureName.trim()) return;
    setSubmitting(true);
    try {
      let signature_image_base64: string | null = null;
      if (signatureFile) {
        signature_image_base64 = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as string);
          r.onerror = () => reject(new Error("Could not read file"));
          r.readAsDataURL(signatureFile);
        });
      }
      const res = await fetch(`/api/review/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          notes,
          signature_name: signatureName,
          signature_image_base64,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submit failed");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error && !snap) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Link unavailable</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!snap) return null;

  if (snap.alreadyResponded || done) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-background to-muted/40">
        <Card className="max-w-md w-full shadow-md">
          <CardHeader>
            <CardTitle>Thank you</CardTitle>
            <CardDescription>
              {done
                ? "Your response has been recorded."
                : "A response was already submitted for this link."}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/40 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">BuildSwift review</p>
          <h1 className="text-2xl font-semibold tracking-tight">{snap.document.title}</h1>
          <div className="flex justify-center gap-2">
            <Badge variant="outline">{snap.document.type.replace("_", " ")}</Badge>
            <Badge variant="secondary">{snap.reviewerEmail}</Badge>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Document</CardTitle>
            {snap.document.description ? (
              <CardDescription>{snap.document.description}</CardDescription>
            ) : null}
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border bg-muted/20 p-4 max-h-72 overflow-y-auto text-sm whitespace-pre-wrap font-mono leading-relaxed">
              {snap.document.content || "—"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your response</CardTitle>
            <CardDescription>Approve or reject with your name. Notes are optional.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant={decision === "approved" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setDecision("approved")}
                >
                  Approve
                </Button>
                <Button
                  type="button"
                  variant={decision === "rejected" ? "destructive" : "outline"}
                  className="flex-1"
                  onClick={() => setDecision("rejected")}
                >
                  Reject
                </Button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Optional comments for the project team"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Typed full name (required)</Label>
                <Input
                  id="name"
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  required
                  placeholder="Jane Smith"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sig">Signature image (optional)</Label>
                <Input
                  id="sig"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSignatureFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting || !decision}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Submit response
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
