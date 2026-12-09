import type { Metadata } from "next";
import { findTemplate } from "@/lib/templates";
import { WorkspaceList } from "./workspace-list";

export const metadata: Metadata = { title: "Workspaces" };

// ?template=... opens the New workspace dialog with that template picked.
export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[] }>;
}) {
  const { template } = await searchParams;
  return <WorkspaceList initialTemplate={findTemplate(template)?.key} />;
}
