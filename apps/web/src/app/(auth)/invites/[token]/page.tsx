import type { Metadata } from "next";
import { AcceptInvite } from "./accept-invite";

export const metadata: Metadata = { title: "Join workspace" };

// Lives in the (auth) group, not (app): people often open an invite link
// BEFORE they have an account, so this page must work logged out.
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <AcceptInvite token={token} />;
}
