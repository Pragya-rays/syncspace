import type { Metadata } from "next";
import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = { title: "Terms", description: "The terms for using SyncSpace." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="8 December 2026">
      <p>SyncSpace is a project built in public and is free to use. By creating an account you agree to the points below.</p>
      <h2>Use it fairly</h2>
      <ul>
        <li>Only invite people who expect to hear from you.</li>
        <li>Don&apos;t use SyncSpace to store passwords, payment details or other sensitive personal data.</li>
        <li>Don&apos;t try to access workspaces you weren&apos;t invited to.</li>
      </ul>
      <h2>No guarantees</h2>
      <p>
        SyncSpace is provided as it is. It may change, have downtime or lose data, so keep your own copy of anything
        important.
      </p>
      <h2>Your content</h2>
      <p>What you put in your workspaces stays yours. Owners can delete a workspace and everything in it at any time.</p>
    </LegalPage>
  );
}
