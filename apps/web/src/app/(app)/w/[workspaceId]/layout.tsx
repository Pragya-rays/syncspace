// /w/[workspaceId]/... : the square brackets make a DYNAMIC segment. Whatever is
// in the URL there (a workspace id) is available as params.workspaceId.
import type { ReactNode } from "react";
import { WorkspaceFrame } from "./workspace-frame";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}
