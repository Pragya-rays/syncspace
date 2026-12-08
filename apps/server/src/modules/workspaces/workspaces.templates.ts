// Workspace templates: a new workspace can start with a ready-made first board,
// its columns and a few starter cards, instead of being empty.
//
// The landing page and the "New workspace" dialog show the same templates
// (apps/web/src/lib/templates.ts). Keep the keys and column names of both files
// in sync: the web file only DISPLAYS a template, this file is what gets created.

type Template = {
  board: string;
  columns: { name: string; tasks: string[] }[];
};

export const WORKSPACE_TEMPLATES = {
  "product-sprint": {
    board: "Sprint board",
    columns: [
      { name: "Backlog", tasks: ["Collect feedback from the last release", "Write a short spec for the next feature"] },
      { name: "This sprint", tasks: ["Agree on the sprint goal as a team"] },
      { name: "In review", tasks: [] },
      { name: "Shipped", tasks: [] },
    ],
  },
  "marketing-campaign": {
    board: "Campaign planner",
    columns: [
      { name: "Ideas", tasks: ["List three angles for the next launch", "Gather customer quotes we can use"] },
      { name: "Drafting", tasks: ["Write the announcement post"] },
      { name: "Scheduled", tasks: [] },
      { name: "Published", tasks: [] },
    ],
  },
  "design-requests": {
    board: "Design requests",
    columns: [
      { name: "Requests", tasks: ["Add each request as a card with a short brief"] },
      { name: "Exploring", tasks: ["Sketch two directions for the onboarding screen"] },
      { name: "In feedback", tasks: [] },
      { name: "Handed off", tasks: [] },
    ],
  },
  "hiring-pipeline": {
    board: "Hiring pipeline",
    columns: [
      { name: "Applied", tasks: ["Add each candidate as a card", "Write the interview scorecard"] },
      { name: "Phone screen", tasks: [] },
      { name: "Interviewing", tasks: [] },
      { name: "Offer sent", tasks: [] },
    ],
  },
  "student-project": {
    board: "Group project",
    columns: [
      { name: "To research", tasks: ["Split the topic into sections", "Collect sources for each section"] },
      { name: "Writing", tasks: ["Draft the introduction"] },
      { name: "Reviewing", tasks: [] },
      { name: "Submitted", tasks: [] },
    ],
  },
  "event-planning": {
    board: "Event plan",
    columns: [
      { name: "To book", tasks: ["Shortlist three venues", "Set the guest list and budget"] },
      { name: "Waiting to hear back", tasks: [] },
      { name: "Confirmed", tasks: [] },
      { name: "Done", tasks: [] },
    ],
  },
} satisfies Record<string, Template>;

export type TemplateKey = keyof typeof WORKSPACE_TEMPLATES;

// z.enum() needs a non-empty tuple, hence the cast.
export const templateKeys = Object.keys(WORKSPACE_TEMPLATES) as [TemplateKey, ...TemplateKey[]];
