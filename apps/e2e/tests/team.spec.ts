import { PASSWORD, addMember, createBoard, createWorkspace, expect, latestEmail, signUp, test, uniqueEmail } from "./fixtures";

test("invite someone, who signs up from the emailed link and joins", async ({ page, browser }) => {
  await signUp(page.request, "Tara");
  const workspaceId = await createWorkspace(page.request, "Tara's studio");
  const inviteeEmail = uniqueEmail("Uma");

  await page.goto(`/w/${workspaceId}/members`);
  await page.getByRole("button", { name: "Invite people" }).click();
  await page.getByLabel("Email").fill(inviteeEmail);
  await page.getByLabel("Role").selectOption("MEMBER");
  await page.getByRole("button", { name: "Create invite" }).click();
  const shownLink = await page.getByLabel("Invite link").inputValue();

  // The same link arrives by email.
  const mail = await latestEmail(inviteeEmail);
  expect(mail.subject).toBe("Tara invited you to Tara's studio on SyncSpace");
  expect(mail.text).toContain(shownLink);

  // The invitee, in their own browser with no account yet.
  const inviteeContext = await browser.newContext();
  const invitee = await inviteeContext.newPage();
  await invitee.goto(shownLink);
  await invitee.getByRole("link", { name: "Create an account" }).click();
  await invitee.getByLabel("Name").fill("Uma");
  await invitee.getByLabel("Email").fill(inviteeEmail);
  await invitee.getByLabel("Password").fill(PASSWORD);
  await invitee.getByRole("button", { name: "Create account" }).click();
  // Signing up brings them back to the invite.
  await invitee.getByRole("button", { name: "Join Tara's studio" }).click();
  await expect(invitee).toHaveURL(new RegExp(`/w/${workspaceId}$`));

  await page.goto(`/w/${workspaceId}/members`);
  await expect(page.getByText("Uma", { exact: true })).toBeVisible();
  await inviteeContext.close();
});

test("a card added in one browser appears in the other, and each sees the other viewing", async ({ page, browser }) => {
  const owner = await signUp(page.request, "Vera");
  const workspaceId = await createWorkspace(page.request, "Vera's crew");
  const boardId = await createBoard(page.request, workspaceId, "Roadmap");

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  const member = await signUp(other.request, "Wes");
  await addMember(page.request, other.request, workspaceId, member.email, "MEMBER");

  const boardUrl = `/w/${workspaceId}/b/${boardId}`;
  await page.goto(boardUrl);
  await other.goto(boardUrl);
  await expect(page.getByRole("heading", { name: "Roadmap" })).toBeVisible();
  await expect(other.getByRole("heading", { name: "Roadmap" })).toBeVisible();

  // Who's viewing (Day 7): each sees the other's initials, never their own.
  const viewers = (p: typeof page) => p.getByRole("list", { name: "Also viewing this board" }).getByRole("listitem");
  await expect(viewers(page)).toContainText([member.name]);
  await expect(viewers(other)).toContainText([owner.name]);

  await page.getByRole("button", { name: "Add card" }).first().click();
  await page.getByLabel("Card title").fill("Pick a launch date");
  await page.getByLabel("Card title").press("Enter");

  // No reload in the other browser: it arrives over the live connection.
  await expect(other.getByRole("list", { name: "Cards in To Do" }).getByText("Pick a launch date")).toBeVisible();

  await otherContext.close();
  await expect(page.getByRole("list", { name: "Also viewing this board" })).toHaveCount(0);
});
