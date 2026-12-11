import { createBoard, createWorkspace, expect, signUp, test } from "./fixtures";

test("create a workspace and a board through the UI", async ({ page }) => {
  await signUp(page.request, "Rosa");
  await page.goto("/workspaces");

  await page.getByRole("button", { name: "New workspace" }).first().click();
  await page.getByLabel("Workspace name").fill("Rosa's team");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/w\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Rosa's team" })).toBeVisible();

  await page.getByRole("button", { name: "New board" }).first().click();
  await page.getByLabel("Board name").fill("Launch plan");
  await page.getByRole("button", { name: "Create board" }).click();
  await page.getByRole("link", { name: /Launch plan/ }).click();
  await expect(page.getByRole("heading", { name: "Launch plan" })).toBeVisible();
  for (const column of ["To Do", "In Progress", "Done"]) {
    await expect(page.getByRole("list", { name: `Cards in ${column}` })).toBeVisible();
  }
});

test("add a card and move it to another column with the keyboard", async ({ page }) => {
  await signUp(page.request, "Sami");
  const workspaceId = await createWorkspace(page.request, "Sami's team");
  const boardId = await createBoard(page.request, workspaceId, "Sprint");
  await page.goto(`/w/${workspaceId}/b/${boardId}`);

  const todo = page.getByRole("list", { name: "Cards in To Do" });
  const inProgress = page.getByRole("list", { name: "Cards in In Progress" });

  // The "Add card" button under To Do: the first one on the board.
  await page.getByRole("button", { name: "Add card" }).first().click();
  await page.getByLabel("Card title").fill("Write the release notes");
  await page.getByLabel("Card title").press("Enter");
  await expect(todo.getByText("Write the release notes")).toBeVisible();

  // Keyboard drag (dnd-kit): Space picks the card up, arrows move it, Space drops it.
  // Wait for each step to land before the next key: dnd-kit starts listening for the arrows
  // only once the drag has begun, and a fast machine (CI) types faster than that.
  const handle = page.getByRole("button", { name: "Move Write the release notes" });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(handle).toHaveAttribute("aria-pressed", "true"); // picked up
  await page.keyboard.press("ArrowRight");
  await expect(inProgress.getByText("Write the release notes")).toBeVisible(); // over In Progress
  await page.keyboard.press("Space");
  await expect(handle).not.toHaveAttribute("aria-pressed", "true"); // dropped

  // Saved on the server, not just moved on screen.
  await page.reload();
  await expect(page.getByRole("list", { name: "Cards in In Progress" }).getByText("Write the release notes")).toBeVisible();
  await expect(page.getByRole("list", { name: "Cards in To Do" }).getByText("Write the release notes")).toHaveCount(0);
});
