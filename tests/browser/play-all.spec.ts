import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { openGame, watchErrors } from "./helpers";

test("every deck can be played to the end (tests/play-all.js)", async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const errors = watchErrors(page);
  await openGame(page, "/?fast");
  const report = await page.evaluate<any>(readFileSync(new URL("../play-all.js", import.meta.url), "utf8"));
  expect(report.problems).toBe("PASS");
  expect(report.decks).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
