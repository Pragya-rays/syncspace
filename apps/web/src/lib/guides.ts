// Update a guide when the feature it describes changes.
import type { Icon } from "@phosphor-icons/react";
import { RocketLaunchIcon, ShieldCheckIcon, SquaresFourIcon, UserPlusIcon } from "@phosphor-icons/react/ssr";
import { TEMPLATES } from "./templates";

export type GuideSection = {
  heading: string;
  paragraphs?: string[];
  /** Numbered steps, rendered as an ordered list. */
  steps?: string[];
  table?: { head: string[]; rows: string[][] };
};

export type Guide = {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  icon: Icon;
  sections: GuideSection[];
};

export const GUIDES: Guide[] = [
  {
    slug: "getting-started",
    title: "Set up your first workspace",
    summary: "Create an account, start a workspace from a template and plan on your first board.",
    minutes: 3,
    icon: RocketLaunchIcon,
    sections: [
      {
        heading: "Create your account",
        paragraphs: [
          "Sign up with your name, your email and a password of at least 8 characters. You are logged in straight away, and you stay logged in on that browser until you log out.",
        ],
      },
      {
        heading: "Create a workspace",
        paragraphs: [
          "A workspace is the home of one team. Everything inside it, from boards to members, is only visible to the people you invite.",
        ],
        steps: [
          "Open Your workspaces and choose New workspace.",
          "Give it your team's name, for example Product team.",
          "Pick a template if one fits your team, or keep Blank.",
          "Choose Create workspace. You become its owner.",
        ],
      },
      {
        heading: "Add a board",
        paragraphs: [
          "If you picked a template, your first board is already there with its columns and a few starter cards. To add another, open the workspace and choose New board. A new board starts with three columns: To Do, In Progress and Done.",
          "Open a board to see its cards. Choose Add card at the bottom of a column, click a card to give it a priority, a due date or an assignee, and drag cards between columns as the work moves along. On the keyboard, Tab to a card's handle, press Space to pick it up, use the arrow keys and press Space again to drop it.",
        ],
      },
      {
        heading: "Next step",
        paragraphs: ["A workspace is more useful with your team in it. Read Invite your team to send your first invite link."],
      },
    ],
  },
  {
    slug: "invite-your-team",
    title: "Invite your team",
    summary: "Send an invite link, choose each person's role and keep track of pending invites.",
    minutes: 2,
    icon: UserPlusIcon,
    sections: [
      {
        heading: "Send an invite",
        paragraphs: ["Owners and admins can invite people. Members and viewers don't see the invite button."],
        steps: [
          "Open the workspace and go to Members.",
          "Choose Invite people.",
          "Enter the person's email and pick their role. You can only give roles below your own.",
          "Copy the link and send it to them in chat or by email.",
        ],
      },
      {
        heading: "What the invite link does",
        paragraphs: [
          "The link belongs to the email address you entered. The person opens it, logs in or creates an account with that email, and joins the workspace with the role you picked.",
          "Each link works once and expires after 7 days. Someone who gets a forwarded link can't use it with a different email.",
        ],
      },
      {
        heading: "Pending invites",
        paragraphs: [
          "Invites that haven't been accepted yet are listed under Members. Revoke one and its link stops working straight away. You can send a new invite any time.",
        ],
      },
    ],
  },
  {
    slug: "roles-and-permissions",
    title: "Choose the right role for each person",
    summary: "What owners, admins, members and viewers can do, and how to change a role later.",
    minutes: 3,
    icon: ShieldCheckIcon,
    sections: [
      {
        heading: "Four roles",
        paragraphs: [
          "Every person in a workspace has exactly one role. The same person can be an owner in one workspace and a viewer in another.",
        ],
        table: {
          head: ["What they can do", "Owner", "Admin", "Member", "Viewer"],
          rows: [
            ["See boards and members", "Yes", "Yes", "Yes", "Yes"],
            ["Create boards", "Yes", "Yes", "Yes", "No"],
            ["Add, edit, move and delete cards", "Yes", "Yes", "Yes", "No"],
            ["Add, rename, reorder and delete columns", "Yes", "Yes", "No", "No"],
            ["Invite people", "Yes", "Yes", "No", "No"],
            ["Change roles and remove people", "Yes", "Yes", "No", "No"],
            ["Rename the workspace", "Yes", "Yes", "No", "No"],
            ["Delete the workspace", "Yes", "No", "No", "No"],
          ],
        },
      },
      {
        heading: "Which role to pick",
        paragraphs: [
          "Give member to the people who do the work. Give admin to the one or two people who look after the team. Give viewer to people who only need to follow along, such as a client, a manager from another team or an interviewer.",
        ],
      },
      {
        heading: "Who can change whom",
        paragraphs: [
          "Roles form a ladder: owner, then admin, member and viewer. You can only change or remove people below you, so an admin can't remove another admin or the owner. Each workspace has exactly one owner, the person who created it.",
          "These rules are checked by the server on every request. Hiding a button in the interface is only a convenience.",
        ],
      },
    ],
  },
  {
    slug: "choosing-a-template",
    title: "Pick a template for your team",
    summary: "What each template sets up, and how to start a workspace from one.",
    minutes: 2,
    icon: SquaresFourIcon,
    sections: [
      {
        heading: "What a template gives you",
        paragraphs: [
          "A template creates your workspace together with its first board, the columns that team usually works in and a few starter cards. Add more boards whenever you need them.",
        ],
      },
      {
        heading: "The templates",
        table: {
          head: ["Template", "Board", "Columns"],
          rows: TEMPLATES.map((t) => [t.team, t.board, t.columns.join(", ")]),
        },
      },
      {
        heading: "Start from a template",
        steps: [
          "Choose Use this template on the home page, or open New workspace inside the app.",
          "Name your workspace.",
          "Check the template you want is selected, then choose Create workspace.",
        ],
      },
    ],
  },
];

export function findGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
