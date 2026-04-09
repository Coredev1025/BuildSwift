import Link from "next/link";
import { Plus, FolderOpen } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateProjectForm } from "@/components/create-project-form";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="text-muted-foreground mt-2 max-w-xl">
            Organize RFIs, submittals, and change orders by job site or contract.
          </p>
        </div>
        <CreateProjectForm />
      </div>

      {!projects?.length ? (
        <Card className="border-dashed bg-muted/20">
          <CardHeader>
            <div className="flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-2">
              <FolderOpen className="size-6" />
            </div>
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>
              Create your first project to start generating construction documents with AI.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateProjectForm
              trigger={
                <Button>
                  <Plus className="size-4" />
                  New project
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md hover:border-primary/20 cursor-pointer">
                  <CardHeader>
                    <CardTitle className="text-lg">{p.name}</CardTitle>
                    <CardDescription>
                      Created {new Date(p.created_at).toLocaleDateString()}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
