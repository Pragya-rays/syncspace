import { createBoard, createWorkspace, expect, signUp, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true }); // a phone

test("the phone menu covers the board, card handles included", async ({ page }) => {
  await signUp(page.request, "Noor");
  const workspaceId = await createWorkspace(page.request, "Noor's team");
  const boardId = await createBoard(page.request, workspaceId, "Sprint");
  const boardUrl = `/api/workspaces/${workspaceId}/boards/${boardId}`;
  const todo = (await (await page.request.get(boardUrl)).json()).board.columns[0].id;
  const res = await page.request.post(`${boardUrl}/tasks`, { data: { columnId: todo, title: "Book the venue" } });
  expect(res.status()).toBe(201);

  await page.goto(`/w/${workspaceId}/b/${boardId}`);
  const handle = page.getByRole("button", { name: "Move Book the venue" });
  await expect(handle).toBeVisible();
  const box = (await handle.boundingBox())!;

  await page.getByRole("button", { name: "Open menu" }).click();
  // Whatever is drawn at the handle's spot now must be part of the menu.
  const onTop = await page.evaluate(
    ({ x, y }) => !!document.elementFromPoint(x, y)?.closest("#mobile-menu"),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(onTop).toBe(true);
});
