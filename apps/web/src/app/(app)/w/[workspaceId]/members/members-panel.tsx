"use client";

import { CheckIcon, CopyIcon, EnvelopeSimpleIcon, UserPlusIcon } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { FormError, SelectField, TextField } from "@/components/ui/field";
import { Avatar, RoleBadge } from "@/components/ui/identity";
import { Modal } from "@/components/ui/modal";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { ROLE_DESCRIPTION, ROLE_LABEL, assignableRoles, can, outranks } from "@/lib/roles";
import type { AssignableRole, Invite, Member, WorkspaceDetail } from "@/lib/types";
import { useMe } from "@/queries/auth";
import { useCreateInvite, useInvites, useRevokeInvite } from "@/queries/invites";
import { useChangeRole, useMembers, useRemoveMember } from "@/queries/members";
import { useCurrentWorkspace } from "@/queries/workspaces";

export function MembersPanel() {
  const { data: workspace } = useCurrentWorkspace();
  // The frame above only renders this page once the workspace has loaded.
  if (!workspace) return null;
  return (
    <div className="flex flex-col gap-10">
      <MemberList workspace={workspace} />
      {can(workspace, "member:invite") ? <PendingInvites workspace={workspace} /> : null}
    </div>
  );
}

// ─── Members ──────────────────────────────────────────────────────────

function MemberList({ workspace }: { workspace: WorkspaceDetail }) {
  const { data: members, isPending, isError, refetch } = useMembers(workspace.id);
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <section aria-labelledby="members-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="members-heading" className="heading-6">
            Members
          </h2>
          <p className="body-6 text-fg-subtle">
            {members
              ? `${members.length} ${members.length === 1 ? "person" : "people"} in this workspace.`
              : " "}
          </p>
        </div>
        {can(workspace, "member:invite") ? (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlusIcon size={16} weight="bold" aria-hidden />
            Invite people
          </Button>
        ) : null}
      </div>

      {isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading members">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : isError ? (
        <ErrorState
          title="We couldn't load the members"
          description="Check your connection and try again."
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
          {members.map((member) => (
            <MemberRow key={member.user.id} member={member} workspace={workspace} />
          ))}
        </ul>
      )}

      {can(workspace, "member:invite") ? (
        <InviteDialog workspace={workspace} open={inviteOpen} onClose={() => setInviteOpen(false)} />
      ) : null}
    </section>
  );
}

function MemberRow({ member, workspace }: { member: Member; workspace: WorkspaceDetail }) {
  const { data: me } = useMe();
  const changeRole = useChangeRole(workspace.id);
  const remove = useRemoveMember(workspace.id);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isMe = member.user.id === me?.id;
  // The ladder rule (same as the server): only act on people strictly below you.
  const below = outranks(workspace.role, member.role);
  const canChangeRole = !isMe && below && can(workspace, "member:update-role");
  const canRemove = !isMe && below && can(workspace, "member:remove");

  function handleRoleChange(role: AssignableRole) {
    changeRole.mutate(
      { userId: member.user.id, role },
      {
        onSuccess: () => toast.success(`${member.user.name} is now ${ROLE_LABEL[role].toLowerCase()}.`),
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  }

  function handleRemove() {
    remove.mutate(member.user.id, {
      onSuccess: () => {
        toast.success(`${member.user.name} was removed from ${workspace.name}.`);
        setConfirmOpen(false);
      },
      onError: (err) => toast.error(getErrorMessage(err)),
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-border px-4 py-4 last:border-b-0">
      <Avatar name={member.user.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate title-4">
          {member.user.name}
          {isMe ? <span className="caption-2 text-fg-subtle"> (you)</span> : null}
        </span>
        <span className="truncate caption-5 text-fg-subtle">{member.user.email}</span>
      </div>
      <span className="hidden caption-5 text-fg-subtle sm:block">Joined {formatDate(member.joinedAt)}</span>

      {canChangeRole ? (
        <select
          aria-label={`Role of ${member.user.name}`}
          value={member.role}
          disabled={changeRole.isPending}
          onChange={(event) => handleRoleChange(event.target.value as AssignableRole)}
          className="rounded-lg border border-border px-2 py-1 caption-1 transition-colors duration-300 hover:border-border-strong disabled:opacity-50"
        >
          {assignableRoles(workspace.role).map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </select>
      ) : (
        <RoleBadge role={member.role} />
      )}

      {canRemove ? (
        <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(true)}>
          Remove
        </Button>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleRemove}
        pending={remove.isPending}
        title={`Remove ${member.user.name}?`}
        description={`They lose access to ${workspace.name} and its boards right away. You can invite them again later.`}
        confirmLabel="Remove member"
      />
    </li>
  );
}

// ─── Inviting ─────────────────────────────────────────────────────────

function InviteDialog({
  workspace,
  open,
  onClose,
}: {
  workspace: WorkspaceDetail;
  open: boolean;
  onClose: () => void;
}) {
  const create = useCreateInvite(workspace.id);
  const roles = assignableRoles(workspace.role);

  function handleClose() {
    create.reset();
    onClose();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    create.mutate({
      email: String(form.get("email")),
      role: String(form.get("role")) as AssignableRole,
    });
  }

  const fieldErrors = getFieldErrors(create.error);
  const formError =
    create.isError && getStatus(create.error) !== 400 ? getErrorMessage(create.error) : undefined;

  // Step 2: the invite exists. There's no email sending yet, so we show the link to share.
  if (create.data) {
    return (
      <Modal
        open={open}
        onClose={handleClose}
        title="Invite created"
        description={`Send this link to ${create.data.invite.email}. It works once and expires in 7 days.`}
      >
        <CopyLink url={create.data.inviteUrl} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => create.reset()}>
            Invite someone else
          </Button>
          <Button onClick={handleClose}>Done</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`Invite to ${workspace.name}`}
      description="They join with the role you pick. Only roles below yours are available."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <FormError message={formError} />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          inputMode="email"
          spellCheck={false}
          placeholder="sam@company.com"
          required
          error={fieldErrors.email}
        />
        <SelectField
          label="Role"
          name="role"
          defaultValue={roles.includes("MEMBER") ? "MEMBER" : roles[0]}
          error={fieldErrors.role}
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}: {ROLE_DESCRIPTION[role].toLowerCase()}
            </option>
          ))}
        </SelectField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating invite…" : "Create invite"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it by hand.");
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-canvas p-1 pl-3">
      <input
        readOnly
        value={url}
        aria-label="Invite link"
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 flex-1 bg-transparent caption-2 text-fg outline-none"
      />
      <Button size="sm" variant="secondary" onClick={copy}>
        {copied ? <CheckIcon size={16} aria-hidden /> : <CopyIcon size={16} aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </Button>
      {/* Screen readers hear the result of the click. */}
      <span className="sr-only" aria-live="polite">
        {copied ? "Link copied" : ""}
      </span>
    </div>
  );
}

function PendingInvites({ workspace }: { workspace: WorkspaceDetail }) {
  const { data: invites, isPending, isError } = useInvites(workspace.id, { enabled: true });

  return (
    <section aria-labelledby="invites-heading" className="flex flex-col gap-4">
      <h2 id="invites-heading" className="title-2">
        Pending invites
      </h2>
      {isPending ? (
        <Skeleton className="h-16 rounded-xl" />
      ) : isError ? (
        <p className="caption-2 text-error">Couldn&apos;t load invites.</p>
      ) : invites.length === 0 ? (
        <p className="body-6 text-fg-subtle">
          No pending invites. People you invite show up here until they join.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
          {invites.map((invite) => (
            <InviteRow key={invite.id} invite={invite} workspaceId={workspace.id} />
          ))}
        </ul>
      )}
    </section>
  );
}

function InviteRow({ invite, workspaceId }: { invite: Invite; workspaceId: string }) {
  const revoke = useRevokeInvite(workspaceId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const expired = new Date(invite.expiresAt) < new Date();

  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-border px-4 py-4 last:border-b-0">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-selected text-fg-subtle">
        <EnvelopeSimpleIcon size={20} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate title-4">{invite.email}</span>
        <span className="truncate caption-5 text-fg-subtle">
          Invited by {invite.invitedBy.name} ·{" "}
          {expired ? "expired" : `expires ${formatDate(invite.expiresAt)}`}
        </span>
      </div>
      <RoleBadge role={invite.role} />
      <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(true)}>
        Revoke
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() =>
          revoke.mutate(invite.id, {
            onSuccess: () => {
              toast.success(`Invite for ${invite.email} revoked.`);
              setConfirmOpen(false);
            },
            onError: (err) => toast.error(getErrorMessage(err)),
          })
        }
        pending={revoke.isPending}
        title="Revoke this invite?"
        description={`The link sent to ${invite.email} stops working. You can send a new one any time.`}
        confirmLabel="Revoke invite"
      />
    </li>
  );
}
