// Every cache key in ONE place. TanStack Query stores each answer under its key;
// two components asking for the same key share one request and one cached result.
//
// Keys are arrays and they nest: ["workspaces", "ws1", "members"] lives "under"
// ["workspaces", "ws1"]. Invalidating ["workspaces", "ws1"] refetches the workspace
// AND its members, invites and boards in one call.
export const queryKeys = {
  me: ["me"] as const,
  workspaces: ["workspaces"] as const,
  workspace: (id: string) => ["workspaces", id] as const,
  members: (id: string) => ["workspaces", id, "members"] as const,
  invites: (id: string) => ["workspaces", id, "invites"] as const,
  boards: (id: string) => ["workspaces", id, "boards"] as const,
  invitePreview: (token: string) => ["invite-preview", token] as const,
};
