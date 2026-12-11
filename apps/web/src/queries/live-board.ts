"use client";

// Keeps an open board in step with changes other people make.
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  removeColumnFromBoard,
  removeTaskFromBoard,
  upsertColumnInBoard,
  upsertTaskInBoard,
} from "@/lib/board-order";
import { type BoardEvents, type Viewer, getLiveSocket, useLive } from "@/lib/live";
import type { BoardDetail } from "@/lib/types";
import { queryKeys } from "./keys";

type Ids = { workspaceId: string; boardId: string };
type Change = (board: BoardDetail) => BoardDetail;

// Turns each event into a change to the cached board, or "reload" when patching isn't enough.
const toChange: { [E in keyof BoardEvents]: (payload: BoardEvents[E]) => Change | "reload" } = {
  "task:created": ({ task }) => (board) => upsertTaskInBoard(board, task),
  "task:updated": ({ task }) => (board) => upsertTaskInBoard(board, task),
  "task:moved": ({ task, renumbered }) => (renumbered ? "reload" : (board) => upsertTaskInBoard(board, task)),
  "task:deleted": ({ taskId }) => (board) => removeTaskFromBoard(board, taskId),
  "column:created": ({ column }) => (board) => upsertColumnInBoard(board, column),
  "column:updated": ({ column }) => (board) => upsertColumnInBoard(board, column),
  "column:moved": ({ column, renumbered }) =>
    renumbered ? "reload" : (board) => upsertColumnInBoard(board, column),
  "column:deleted": ({ columnId }) => (board) => removeColumnFromBoard(board, columnId),
};

/** `paused` while a card or column is being dragged: changes wait until it's dropped. */
export function useLiveBoard({ workspaceId, boardId }: Ids, paused: boolean) {
  const queryClient = useQueryClient();
  const pausedRef = useRef(paused);
  const held = useRef<{ changes: Change[]; reload: boolean }>({ changes: [], reload: false });
  const flushRef = useRef<() => void>(() => {});

  useEffect(() => {
    const socket = getLiveSocket();
    const key = queryKeys.board(workspaceId, boardId);
    const reload = () => void queryClient.invalidateQueries({ queryKey: key });

    function apply(changes: Change[]) {
      queryClient.setQueryData<BoardDetail>(key, (board) => (board ? changes.reduce((b, c) => c(b), board) : board));
      // A fetch already on its way may hold data from before this change, so fetch again.
      if (queryClient.isFetching({ queryKey: key }) > 0) reload();
    }

    flushRef.current = () => {
      const { changes, reload: needsReload } = held.current;
      held.current = { changes: [], reload: false };
      if (needsReload) reload();
      else if (changes.length > 0) apply(changes);
    };

    function receive(change: Change | "reload") {
      if (pausedRef.current) {
        if (change === "reload") held.current.reload = true;
        else held.current.changes.push(change);
      } else if (change === "reload") {
        reload();
      } else {
        apply([change]);
      }
    }

    // Rooms don't survive a reconnect, so join again each time we connect. The reload catches
    // anything that changed before we joined or while we were disconnected.
    const join = () =>
      socket.emit("board:join", boardId, (result) => {
        if (result.ok) reload();
      });
    if (socket.connected) join();
    socket.on("connect", join);

    const listeners = (Object.keys(toChange) as (keyof BoardEvents)[]).map((event) => {
      const listener = (payload: BoardEvents[typeof event]) => {
        if (payload.boardId !== boardId) return;
        receive((toChange[event] as (p: typeof payload) => Change | "reload")(payload));
      };
      // Socket.IO's types can't follow an event name held in a variable.
      socket.on(event, listener as never);
      return () => socket.off(event, listener as never);
    });

    return () => {
      socket.off("connect", join);
      for (const off of listeners) off();
      if (socket.connected) socket.emit("board:leave", boardId);
      held.current = { changes: [], reload: false };
    };
  }, [workspaceId, boardId, queryClient]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) flushRef.current();
  }, [paused]);
}

/**
 * Everyone with this board open right now, you included. The server sends the list after we
 * join (useLiveBoard does that) and whenever someone arrives or leaves. Empty while offline,
 * because the list can't be trusted then; reconnecting joins again and brings a fresh one.
 */
export function useBoardViewers(boardId: string): Viewer[] {
  const status = useLive((s) => s.status);
  const [latest, setLatest] = useState<{ boardId: string; viewers: Viewer[] } | null>(null);

  useEffect(() => {
    const socket = getLiveSocket();
    const onUpdate = (payload: { boardId: string; viewers: Viewer[] }) => {
      if (payload.boardId === boardId) setLatest(payload);
    };
    socket.on("presence:update", onUpdate);
    return () => {
      socket.off("presence:update", onUpdate);
    };
  }, [boardId]);

  if (status !== "online" || latest?.boardId !== boardId) return [];
  return latest.viewers;
}

/** If someone removes you from this workspace while you're in it, leave it right away. */
export function useRemovedFromWorkspace(workspaceId: string, workspaceName: string | undefined) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const nameRef = useRef(workspaceName);
  useEffect(() => {
    nameRef.current = workspaceName;
  }, [workspaceName]);

  useEffect(() => {
    const socket = getLiveSocket();
    const onRevoked = ({ workspaceId: revokedId }: { workspaceId: string }) => {
      if (revokedId !== workspaceId) return;
      toast(`You were removed from ${nameRef.current ?? "this workspace"}.`);
      router.replace("/workspaces");
      queryClient.removeQueries({ queryKey: queryKeys.workspace(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true });
    };
    socket.on("access:revoked", onRevoked);
    return () => {
      socket.off("access:revoked", onRevoked);
    };
  }, [workspaceId, queryClient, router]);
}
