import { addMember, createBoard, createWorkspace, expect, signUp, test } from "./fixtures";

test("someone assigns you a card: the bell counts it live, and opening it takes you to the board", async ({
  page,
  browser,
}) => {
  const owner = await signUp(page.request, "Yara");
  const workspaceId = await createWorkspace(page.request, "Yara's lab");
  const boardId = await createBoard(page.request, workspaceId, "Experiments");

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await signUp(other.request, "Zed");
  const { user: zed } = await (await other.request.get("/api/auth/me")).json();
  await addMember(page.request, other.request, workspaceId, zed.email, "MEMBER");

  // Zed is on the workspaces page, not the board: the bell works everywhere.
  await other.goto("/workspaces");
  const bell = other.getByRole("button", { name: /^Notifications/ });
  await expect(bell).toHaveAccessibleName("Notifications");

  const { board } = await (await page.request.get(`/api/workspaces/${workspaceId}/boards/${boardId}`)).json();
  const res = await page.request.post(`/api/workspaces/${workspaceId}/boards/${boardId}/tasks`, {
    data: { columnId: board.columns[0].id, title: "Calibrate the sensor", assigneeId: zed.id },
  });
  expect(res.status()).toBe(201);

  // No reload: the worker sends it over the live connection.
  await expect(bell).toHaveAccessibleName("Notifications, 1 unread");

  await bell.click();
  const panel = other.getByRole("dialog", { name: "Notifications" });
  const row = panel.getByRole("link", { name: `Unread: ${owner.name} assigned you “Calibrate the sensor”` });
  await expect(row).toBeVisible();

  // Escape closes it and puts focus back on the bell.
  await other.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(bell).toBeFocused();

  await bell.click();
  await row.click();
  await expect(other).toHaveURL(new RegExp(`/w/${workspaceId}/b/${boardId}$`));
  await expect(other.getByRole("heading", { name: "Experiments" })).toBeVisible();
  await expect(bell).toHaveAccessibleName("Notifications");

  // Read stays read after a reload.
  await other.reload();
  await expect(bell).toHaveAccessibleName("Notifications");

  await otherContext.close();
});
