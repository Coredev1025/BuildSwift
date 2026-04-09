"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { sendForReview } from "@/actions/documents";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";

type Props = {
  documentId: string;
  canSend: boolean;
  reason?: string;
};

export function SendReviewDialog({ documentId, canSend, reason }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const list = emails
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!list.length) {
      toast({ title: "Add at least one email", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      await sendForReview(documentId, list);
      toast({
        title: "Review invitations sent",
        description: "Reviewers will use their personal secure links.",
      });
      setOpen(false);
      setEmails("");
      router.refresh();
    } catch (err) {
      toast({
        title: "Could not send",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={!canSend} title={!canSend ? reason : undefined}>
          <Send className="size-4" />
          Send for review
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Send for review</DialogTitle>
            <DialogDescription>
              Enter one or more reviewer emails (comma or newline separated). Each person receives a
              unique secure link.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="emails">Reviewer emails</Label>
            <Textarea
              id="emails"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder={"reviewer1@gc.com\nreviewer2@arch.com"}
              rows={4}
              className="resize-none font-mono text-sm"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Sending…" : "Send invitations"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
