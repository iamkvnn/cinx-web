import { expect, test } from "@playwright/test";
import { learnerSession } from "./agent2.helpers";

/**
 * Learning paths. Creating or editing one goes through the assistant service's pending-actions (draft, approve);
 * on this stack that service is down and the gateway answers 500 on /assistant/*, so only the read side runs.
 */

// seeded learner (dung.vo) with an active learning path
const WITH_PATH = 8;

test("L-08 a seeded learning path is listed and opens", async ({ page, request }) => {
  const { a } = await learnerSession(page, request, WITH_PATH);
  const paths: { id: string; title: string }[] = (await (await a.get("/learning/paths")).json()).data;
  expect(paths.length).toBeGreaterThan(0);
  const { id, title } = paths[0];

  await page.goto("/learning-paths");
  await expect(page.getByText(title).first()).toBeVisible();
  await page.goto(`/learning-paths?path=${id}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});

test.skip("L-08 create a manual path in the workspace and see it listed (no assistant service: POST /assistant/pending-actions answers 500)", () => {});

test.skip("L-09 the workspace opens from a path (editing a path starts an assistant draft: POST /assistant/pending-actions answers 500)", () => {});
