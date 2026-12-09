import type { ReactNode } from "react";
import { WorkspaceFrame } from "./workspace-frame";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}
