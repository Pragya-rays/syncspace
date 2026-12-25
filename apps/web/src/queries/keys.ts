// Keys nest, so invalidating a workspace also refetches its members, invites and boards.
export const queryKeys = {
  me: ["me"] as const,
  workspaces: ["workspaces"] as const,
  workspace: (id: string) => ["workspaces", id] as const,
  members: (id: string) => ["workspaces", id, "members"] as const,
  invites: (id: string) => ["workspaces", id, "invites"] as const,
  boards: (id: string) => ["workspaces", id, "boards"] as const,
  board: (workspaceId: string, boardId: string) => ["workspaces", workspaceId, "boards", boardId] as const,
  comments: (workspaceId: string, boardId: string, taskId: string) =>
    ["workspaces", workspaceId, "boards", boardId, "comments", taskId] as const,
  activity: (id: string) => ["workspaces", id, "activity"] as const,
  invitePreview: (token: string) => ["invite-preview", token] as const,
  notifications: ["notifications"] as const,
};
