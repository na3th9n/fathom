import { test, expect, type Page } from "@playwright/test";
import { currentOcean, openGame, playable, startFiveOceans, tap, watchErrors } from "./helpers";

const BEST = "fathom2.best.five-oceans.learn";
const card = (page: Page) => page.locator('.card[data-deck="five-oceans"]');

const cases = [
  { name: "text that is not JSON", legend: "{not json", mode: "{not json", best: "{not json" },
  { name: "JSON of the wrong shape", legend: '{"w":"wide","h":{}}', mode: "expert", best: '{"score":"low"}' },
  { name: "JSON null and arrays", legend: "null", mode: "", best: "[]" },
];

for (const c of cases) {
  test(`corrupt saved settings do not break the game: ${c.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(([entries]) => { for (const [k, v] of entries) localStorage.setItem(k, v); },
      [[["fathom.legend", c.legend], ["fathom2.mode", c.mode], [BEST, c.best]]]);
    await openGame(page);

    await expect(page.locator("#modeLearn")).toHaveAttribute("aria-selected", "true");
    await expect(card(page).locator(".best")).toBeHidden();
    const size = await page.locator("#legend").evaluate((el) => [el.style.getPropertyValue("--lw"), el.style.getPropertyValue("--lh")]);
    for (const v of size) expect(v).toMatch(/^\d+(\.\d+)?px$/);

    // a whole run works, and finishing it replaces the corrupt best score
    let { at } = await startFiveOceans(page);
    for (let i = 1; i <= 5; i++) {
      await tap(page, at);
      if (i === 5) break;
      await page.waitForFunction((n) => (window as any).__fathom.run.done === n, i);
      await playable(page);
      at = (await currentOcean(page)).at;
    }
    await expect(page.locator("#results")).toContainText("New record!");
    const best = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), BEST);
    expect(Number.isFinite(best.score) && Number.isFinite(best.ms)).toBe(true);
    expect(errors).toEqual([]);
  });
}
