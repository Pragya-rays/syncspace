import { PASSWORD, expect, latestEmail, signUp, test, uniqueEmail } from "./fixtures";

test("sign up, log out and log back in", async ({ page }) => {
  const email = uniqueEmail("Nina");
  await page.goto("/register");
  await page.getByLabel("Name").fill("Nina");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/workspaces$/);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  // Logged out for real: the app sends you back to the login page.
  await page.goto("/workspaces");
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
});

test("a wrong password shows an error and stays on the login page", async ({ page, request }) => {
  const user = await signUp(request, "Omar"); // `request` has its own cookies; the page is logged out
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("reset a forgotten password with the emailed link", async ({ page, request }) => {
  const user = await signUp(request, "Priya");
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send reset link" }).click();

  // The API queued the email; the worker sent it to Mailpit.
  const mail = await latestEmail(user.email);
  expect(mail.subject).toBe("Reset your SyncSpace password");
  const link = mail.text.match(/http\S+\/reset-password\/\S+/)?.[0];
  expect(link).toBeTruthy();

  await page.goto(link!);
  await page.getByLabel("New password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();
  await page.getByRole("link", { name: "Log in" }).click();

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
});
