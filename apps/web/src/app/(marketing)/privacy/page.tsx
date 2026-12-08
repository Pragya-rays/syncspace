import type { Metadata } from "next";
import { GITHUB_URL } from "../_components/site-footer";
import { LegalPage } from "../_components/legal-page";

export const metadata: Metadata = { title: "Privacy", description: "What SyncSpace stores about you and why." };

// Plain and specific: only what the app actually stores today.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="8 December 2026">
      <p>
        SyncSpace is a project built in public. This page lists everything the app stores about you, and why.
      </p>
      <h2>What we store</h2>
      <ul>
        <li>Your name and email address, so teammates can recognise you and invites can find you.</li>
        <li>Your password, only as a bcrypt hash. Nobody, including us, can read the original.</li>
        <li>Your sessions, stored as hashes, so you can stay logged in and log out again.</li>
        <li>What you create: workspaces, boards, cards, memberships and invites.</li>
      </ul>
      <h2>Cookies</h2>
      <p>
        Two cookies keep you logged in: a short lived access cookie and a refresh cookie. Page scripts can't read either
        of them. There are no advertising or analytics cookies, and nothing is shared with third parties.
      </p>
      <h2>Who can see your data</h2>
      <p>
        Your name and email are visible to the members of workspaces you belong to. Everything inside a workspace is
        only visible to its members.
      </p>
      <h2>Questions</h2>
      <p>
        Open an issue on{" "}
        <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="text-action hover:underline">
          GitHub
        </a>{" "}
        and we&apos;ll answer there.
      </p>
    </LegalPage>
  );
}
