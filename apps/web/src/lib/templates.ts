// Workspace templates as the web app SHOWS them (landing page, guides, the
// "New workspace" dialog). What actually gets created lives on the server in
// apps/server/src/modules/workspaces/workspaces.templates.ts: keep the keys and
// column names of both files in sync.
//
// Icons come from "@phosphor-icons/react/ssr": the SSR build has no React context,
// so it works in server components AND client components.
import type { Icon } from "@phosphor-icons/react";
import {
  CalendarCheckIcon,
  MegaphoneIcon,
  PenNibIcon,
  RocketLaunchIcon,
  StudentIcon,
  UserFocusIcon,
} from "@phosphor-icons/react/ssr";

export type TemplateKey =
  | "product-sprint"
  | "marketing-campaign"
  | "design-requests"
  | "hiring-pipeline"
  | "student-project"
  | "event-planning";

export type WorkspaceTemplate = {
  key: TemplateKey;
  /** Who it's for, e.g. "Product and engineering". */
  team: string;
  /** The name of the board it creates. */
  board: string;
  description: string;
  columns: string[];
  icon: Icon;
};

export const TEMPLATES: WorkspaceTemplate[] = [
  {
    key: "product-sprint",
    team: "Product and engineering",
    board: "Sprint board",
    description: "Plan two week sprints, review work before it ships and keep the backlog in one place.",
    columns: ["Backlog", "This sprint", "In review", "Shipped"],
    icon: RocketLaunchIcon,
  },
  {
    key: "marketing-campaign",
    team: "Marketing",
    board: "Campaign planner",
    description: "Take every post, email and launch from first idea to published, with nothing lost in chat.",
    columns: ["Ideas", "Drafting", "Scheduled", "Published"],
    icon: MegaphoneIcon,
  },
  {
    key: "design-requests",
    team: "Design",
    board: "Design requests",
    description: "Collect requests from the rest of the company and show where each one stands.",
    columns: ["Requests", "Exploring", "In feedback", "Handed off"],
    icon: PenNibIcon,
  },
  {
    key: "hiring-pipeline",
    team: "Hiring",
    board: "Hiring pipeline",
    description: "Move each candidate from application to offer, and give interviewers viewer access.",
    columns: ["Applied", "Phone screen", "Interviewing", "Offer sent"],
    icon: UserFocusIcon,
  },
  {
    key: "student-project",
    team: "Students",
    board: "Group project",
    description: "Split a group assignment into sections so everyone can see who is writing what.",
    columns: ["To research", "Writing", "Reviewing", "Submitted"],
    icon: StudentIcon,
  },
  {
    key: "event-planning",
    team: "Events",
    board: "Event plan",
    description: "Track venues, speakers and suppliers from the first call to a confirmed booking.",
    columns: ["To book", "Waiting to hear back", "Confirmed", "Done"],
    icon: CalendarCheckIcon,
  },
];

export function findTemplate(key: unknown): WorkspaceTemplate | undefined {
  return TEMPLATES.find((t) => t.key === key);
}
