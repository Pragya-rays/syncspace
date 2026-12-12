import type { Metadata } from "next";
import { ActivityPanel } from "./activity-panel";

export const metadata: Metadata = { title: "Activity" };

export default function ActivityPage() {
  return <ActivityPanel />;
}
