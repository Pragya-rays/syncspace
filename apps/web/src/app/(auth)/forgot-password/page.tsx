import type { Metadata } from "next";
import { ForgotPasswordForm } from "../_components/auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
