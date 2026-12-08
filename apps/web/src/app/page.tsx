import { redirect } from "next/navigation";

// "/" has no page of its own yet: send people to their workspaces. If they're
// not logged in, the app shell sends them on to /login.
export default function Home() {
  redirect("/workspaces");
}
