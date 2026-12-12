import { expect, signUp, test } from "./fixtures";

test.use({ colorScheme: "dark" }); // the computer is in dark mode

test("the app follows the computer's dark mode, the button overrides it, and the landing page stays light", async ({
  page,
}) => {
  await signUp(page.request, "Kai");
  const html = page.locator("html");

  // Dark from the very first paint: the head script sets it before <body> exists, so the
  // page is never drawn light first. Record when the attribute first appears.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      (window as unknown as { themeBeforeBody: boolean }).themeBeforeBody = document.body === null;
      observer.disconnect();
      // Runs before <html> itself exists, so watch the whole document.
    }).observe(document, { subtree: true, attributeFilter: ["data-theme"] });
  });
  await page.goto("/workspaces");
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => (window as unknown as { themeBeforeBody: boolean }).themeBeforeBody)).toBe(true);

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();

  // The choice is remembered, even though the computer is still dark.
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");

  // The landing page is always light.
  await page.goto("/");
  await expect(html).not.toHaveAttribute("data-theme", /.*/);
});
