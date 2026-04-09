"use client";

import { useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

type Props = {
  docType: string;
  content: string;
  canUse: boolean;
  reason?: string;
  onApplySuggestion: (text: string) => void;
};

export function MissingScopeDialog({ docType, content, canUse, reason, onApplySuggestion }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  async function run() {
    if (!content.trim()) {
      toast({ title: "Add document content first", variant: "destructive" });
      return;
    }
    setLoading(true);
    setIssues([]);
    setSuggestions([]);
    try {
      const res = await fetch("/api/ai/missing-scope", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: docType, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setIssues(data.issues ?? []);
      setSuggestions(data.suggestions ?? []);
      if (!data.issues?.length && !data.suggestions?.length) {
        toast({ title: "No issues reported", description: "Try adding more detail to the body." });
      }
    } catch (e) {
      toast({
        title: "Analysis failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) {
          setIssues([]);
          setSuggestions([]);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={!canUse} title={!canUse ? reason : undefined}>
          <Search className="size-4" />
          Check missing scope
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Missing scope analysis</DialogTitle>
          <DialogDescription>
            AI review for gaps, ambiguities, and risk areas. Results are suggestions only.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 py-2">
          <Button type="button" onClick={run} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            Run analysis
          </Button>
        </div>
        {issues.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">Potential issues</p>
            <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
              {issues.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {suggestions.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">Suggested additions</p>
            <ul className="space-y-2">
              {suggestions.map((t, i) => (
                <li key={i} className="flex gap-2 items-start text-sm">
                  <span className="text-muted-foreground flex-1">{t}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={() => {
                      onApplySuggestion(t);
                      toast({ title: "Inserted into document body" });
                    }}
                  >
                    Insert
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
