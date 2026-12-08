"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { FormError } from "@/components/ui/field";
import { RoleBadge } from "@/components/ui/identity";
import { getErrorMessage, getStatus } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { InvitePreview, User } from "@/lib/types";
import { useLogout, useMe } from "@/queries/auth";
import { useAcceptInvite, useInvitePreview } from "@/queries/invites";

/**
 * One page, several situations:
 *   link is bad, used or expired → say so plainly
 *   logged out                   → log in or sign up, then come straight back here (?next=)
 *   logged in as someone else    → explain, offer to switch account
 *   logged in as the invitee     → one button: join
 */
export function AcceptInvite({ token }: { token: string }) {
  const preview = useInvitePreview(token);
  const me = useMe();

  if (preview.isPending || me.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading invite">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (preview.isError) {
    return getStatus(preview.error) === 404 ? (
      <Message
        title="This invite link doesn't work"
        description="It may be mistyped, or it was revoked. Ask whoever invited you for a new link."
      />
    ) : (
      <Message title="We couldn't load this invite" description={getErrorMessage(preview.error)} />
    );
  }

  const invite = preview.data;
  if (invite.status === "accepted") {
    return (
      <Message
        title="This invite was already used"
        description="Each link works once. If that was you, the workspace is already in your list."
      />
    );
  }
  if (invite.status === "expired") {
    return (
      <Message
        title="This invite has expired"
        description={`Links last 7 days. Ask ${invite.invitedBy.name} to send a new one.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <InviteSummary invite={invite} />
      {me.data ? (
        <LoggedIn token={token} invite={invite} user={me.data} />
      ) : (
        <LoggedOut token={token} invite={invite} />
      )}
    </div>
  );
}

function Message({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="heading-5">{title}</h1>
        <p className="body-6 text-fg-subtle">{description}</p>
      </div>
      <ButtonLink href="/workspaces" variant="secondary">
        Go to my workspaces
      </ButtonLink>
    </div>
  );
}

function InviteSummary({ invite }: { invite: InvitePreview }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="caption-1 text-fg-subtle">{invite.invitedBy.name} invited you to</p>
      <h1 className="heading-5 break-words">{invite.workspace.name}</h1>
      <div className="flex flex-wrap items-center gap-2 caption-2 text-fg-subtle">
        <span>You&apos;ll join as</span>
        <RoleBadge role={invite.role} />
        <span>· expires {formatDate(invite.expiresAt)}</span>
      </div>
    </div>
  );
}

function LoggedOut({ token, invite }: { token: string; invite: InvitePreview }) {
  const next = encodeURIComponent(`/invites/${token}`);
  return (
    <div className="flex flex-col gap-4">
      <p className="body-6 text-fg-subtle">
        This invite is for <span className="body-5 text-fg">{invite.email}</span>. Log in or create an account
        with that email to join.
      </p>
      <div className="flex flex-col gap-2">
        <ButtonLink href={`/register?next=${next}`}>Create an account</ButtonLink>
        <ButtonLink href={`/login?next=${next}`} variant="secondary">
          I already have an account
        </ButtonLink>
      </div>
    </div>
  );
}

function LoggedIn({ token, invite, user }: { token: string; invite: InvitePreview; user: User }) {
  const router = useRouter();
  const accept = useAcceptInvite(token);
  const logout = useLogout();

  // The server checks this too (403). Checking here just explains it before they click.
  if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="rounded-lg bg-warning-subtle px-3 py-2 body-6 text-warning">
          This invite is for {invite.email}, but you&apos;re logged in as {user.email}.
        </p>
        <Button
          variant="secondary"
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, {
              onSettled: () => router.replace(`/login?next=${encodeURIComponent(`/invites/${token}`)}`),
            })
          }
        >
          {logout.isPending ? "Logging out…" : `Log out and switch to ${invite.email}`}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <FormError message={accept.isError ? getErrorMessage(accept.error) : undefined} />
      <Button
        disabled={accept.isPending}
        onClick={() =>
          accept.mutate(undefined, {
            onSuccess: (workspace) => {
              toast.success(`Welcome to ${workspace.name}.`);
              router.replace(`/w/${workspace.id}`);
            },
          })
        }
      >
        {accept.isPending ? "Joining…" : `Join ${invite.workspace.name}`}
      </Button>
      <p className="caption-5 text-center text-fg-subtle">Logged in as {user.email}</p>
    </div>
  );
}
