// Timings in /demo/syncspace-demo.mp4, in seconds. Update these after re-recording.
export const DEMO_DURATION = 46.2;

export const DEMO_CHAPTERS = [
  { start: 0, title: "Sign up" },
  { start: 7.7, title: "Pick a template" },
  { start: 14.6, title: "Plan on the board" },
  { start: 34.1, title: "Invite your team" },
];

export const DEMO_MOMENTS = {
  workspace: 7.7,
  drag: 20.5,
  details: 24,
  invite: 34.1,
};

/** Seconds from the start of sign up to the board being open. */
export const DEMO_SIGNUP_TO_BOARD = Math.round(DEMO_CHAPTERS[2]!.start);

export const DEMO_SEEK_EVENT = "demo:seek";

export function formatTimestamp(seconds: number) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
