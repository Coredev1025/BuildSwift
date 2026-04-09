import Link from "next/link";
import { FileText } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Doc = {
  id: string;
  title: string;
  type: string;
  status: string;
  approval_state: string | null;
  updated_at: string;
};

const typeLabels: Record<string, string> = {
  rfi: "RFI",
  submittal: "Submittal",
  change_order: "Change Order",
};

const statusVariant = (s: string) => {
  if (s === "final") return "default" as const;
  if (s === "sent") return "secondary" as const;
  return "outline" as const;
};

export function ProjectDocList({
  type,
  documents,
  projectId,
}: {
  type: string;
  documents: Doc[];
  projectId: string;
}) {
  const list = documents.filter((d) => d.type === type);
  if (!list.length) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground text-sm">
        No {typeLabels[type] ?? type} documents yet.
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {list.map((d) => (
        <li key={d.id}>
          <Link href={`/projects/${projectId}/documents/${d.id}`}>
            <Card className="transition-colors hover:bg-muted/40 hover:border-primary/15">
              <CardHeader className="py-4 flex-row items-center justify-between gap-4 space-y-0">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                    <FileText className="size-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-base font-medium truncate">{d.title}</CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Updated {new Date(d.updated_at).toLocaleString()}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0 justify-end">
                  <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
                  {d.approval_state ? <Badge variant="muted">{d.approval_state}</Badge> : null}
                </div>
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
