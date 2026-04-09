import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewDocumentMenu } from "@/components/new-document-menu";
import { ProjectDocList } from "@/components/project-doc-list";

type PageProps = { params: Promise<{ projectId: string }> };

export default async function ProjectPage({ params }: PageProps) {
  const { projectId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: project } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", projectId)
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!project) notFound();

  const { data: documents } = await supabase
    .from("documents")
    .select("id, title, type, status, approval_state, updated_at")
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false });

  const docs = documents ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground mb-1">
            <Link href="/" className="hover:text-foreground">
              Projects
            </Link>
            <span className="mx-2">/</span>
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
        </div>
        <NewDocumentMenu projectId={projectId} />
      </div>

      <Tabs defaultValue="rfi" className="gap-6">
        <TabsList>
          <TabsTrigger value="rfi">RFIs</TabsTrigger>
          <TabsTrigger value="submittal">Submittals</TabsTrigger>
          <TabsTrigger value="change_order">Change orders</TabsTrigger>
        </TabsList>
        <TabsContent value="rfi">
          <ProjectDocList type="rfi" documents={docs} projectId={projectId} />
        </TabsContent>
        <TabsContent value="submittal">
          <ProjectDocList type="submittal" documents={docs} projectId={projectId} />
        </TabsContent>
        <TabsContent value="change_order">
          <ProjectDocList type="change_order" documents={docs} projectId={projectId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
