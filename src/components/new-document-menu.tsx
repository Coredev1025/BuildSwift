"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, ChevronDown } from "lucide-react";
import { createDocument } from "@/actions/documents";
import type { DocumentType } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/hooks/use-toast";

export function NewDocumentMenu({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function create(type: DocumentType) {
    setLoading(true);
    try {
      const id = await createDocument(projectId, type);
      toast({ title: "Document created" });
      router.push(`/projects/${projectId}/documents/${id}`);
      router.refresh();
    } catch (e) {
      toast({
        title: "Could not create document",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={loading}>
          <Plus className="size-4" />
          New document
          <ChevronDown className="size-4 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => create("rfi")}>RFI</DropdownMenuItem>
        <DropdownMenuItem onClick={() => create("submittal")}>Submittal</DropdownMenuItem>
        <DropdownMenuItem onClick={() => create("change_order")}>Change order</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
