import type { Metadata } from "next";
import { BoardList } from "./board-list";

export const metadata: Metadata = { title: "Boards" };

export default function BoardsPage() {
  return <BoardList />;
}
