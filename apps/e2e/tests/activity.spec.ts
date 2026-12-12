import { addMember, createBoard, createWorkspace, expect, signUp, test } from "./fixtures";

test("the Activity tab lists what happened in the workspace, newest first", async ({ page, browser }) => {
  const owner = await signUp(page.request, "Iris");
  const workspaceId = await createWorkspace(page.request, "Iris's shop");
  const boardId = await createBoard(page.request, workspaceId, "Orders");

  const otherContext = await browser.newContext();
  await signUp(otherContext.request, "Jon");
  const { user: jon } = await (await otherContext.request.get("/api/auth/me")).json();
  await addMember(page.request, otherContext.request, workspaceId, jon.email, "MEMBER");
  await otherContext.close();

  const { board } = await (await page.request.get(`/api/workspaces/${workspaceId}/boards/${boardId}`)).json();
  const res = await page.request.post(`/api/workspaces/${workspaceId}/boards/${boardId}/tasks`, {
    data: { columnId: board.columns[0].id, title: "Pack order 1042", assigneeId: jon.id },
  });
  expect(res.status()).toBe(201);

  await page.goto(`/w/${workspaceId}`);
  await page.getByRole("link", { name: "Activity" }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/activity$`));
  await expect(page.getByRole("heading", { name: "Activity", level: 2 })).toBeVisible();

  // The worker saves entries in the background, so reload until the last one is in.
  const items = page.getByRole("region", { name: "Activity" }).getByRole("listitem");
  await expect(async () => {
    await page.reload();
    await expect(items.filter({ hasText: "assigned “Pack order 1042” to Jon" })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  await expect(page.getByRole("heading", { name: "Today", level: 3 })).toBeVisible();
  // "added" and "assigned" happen in the same request, so only the others have a fixed order.
  await expect(items).toContainText([
    `${owner.name} added “Pack order 1042” to To Do`,
    "Jon joined as Member",
    `${owner.name} created the board Orders`,
  ]);

  // The board name under an entry opens that board.
  await items.filter({ hasText: "added “Pack order 1042”" }).getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/b/${boardId}$`));
});
