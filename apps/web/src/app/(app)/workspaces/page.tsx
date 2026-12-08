import type { Metadata } from "next";
import { findTemplate } from "@/lib/templates";
import { WorkspaceList } from "./workspace-list";

export const metadata: Metadata = { title: "Workspaces" };

// /workspaces?template=hiring-pipeline (from "Use this template" on the home page)
// opens the "New workspace" dialog with that template already picked.
export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[] }>;
}) {
  const { template } = await searchParams;
  return <WorkspaceList initialTemplate={findTemplate(template)?.key} />;
}
