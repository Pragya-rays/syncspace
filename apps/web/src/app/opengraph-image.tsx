// The picture shown when a SyncSpace link is shared (Slack, WhatsApp, LinkedIn...).
// Next.js renders this JSX to a PNG at build time and adds the og:image tags itself.
import { ImageResponse } from "next/og";

export const alt = "SyncSpace: keep your whole team on the same board";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const columns = [
    { name: "Backlog", cards: 2 },
    { name: "This sprint", cards: 3 },
    { name: "In review", cards: 1 },
    { name: "Shipped", cards: 2 },
  ];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#f6f6f4",
          color: "#18181b",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36, fontWeight: 600 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: "#2e54c2", display: "flex" }} />
          SyncSpace
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 600, lineHeight: 1 }}>Keep your whole team on the same board</div>
          <div style={{ fontSize: 32, color: "#5c5c62" }}>Workspaces, Kanban boards, invite links and clear roles.</div>
        </div>
        <div style={{ display: "flex", gap: 24 }}>
          {columns.map((column) => (
            <div key={column.name} style={{ display: "flex", flexDirection: "column", gap: 12, width: 240 }}>
              <div style={{ fontSize: 20, color: "#5c5c62" }}>{column.name}</div>
              {Array.from({ length: column.cards }, (_, i) => (
                <div
                  key={i}
                  style={{ height: 24, borderRadius: 8, background: "#ffffff", border: "2px solid #e1e1dc", display: "flex" }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
