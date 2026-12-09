import type { Metadata } from "next";
import { ResetPasswordForm } from "../../_components/auth-forms";

// The token is in the URL: keep it out of the Referer sent to other sites.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ResetPasswordForm token={token} />;
}
