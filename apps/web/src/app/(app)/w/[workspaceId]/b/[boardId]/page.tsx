import type { Metadata } from "next";
import { BoardView } from "./board-view";

export const metadata: Metadata = { title: "Board" };

export default async function BoardPage({ params }: { params: Promise<{ workspaceId: string; boardId: string }> }) {
  const { workspaceId, boardId } = await params;
  return <BoardView workspaceId={workspaceId} boardId={boardId} />;
}
