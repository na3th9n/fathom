import { test, expect } from "@playwright/test";
import { LAND, currentOcean, openGame, playable, runState, sampleStates, startFiveOceans, tap, watchErrors } from "./helpers";

// These run in normal mode (no ?fast), because the bugs they guard against live in the game's delayed callbacks.
// Taps that race one of those callbacks happen inside a single page.evaluate: Playwright's own clicks wait for
// steady frames, which can take longer than the delay under test when WebGL is drawn in software.
let errors: string[];
test.beforeEach(async ({ page }) => { errors = watchErrors(page); await openGame(page); });
test.afterEach(() => { expect(errors).toEqual([]); });

test.describe("Spyglass", () => {
  test("answering while it glows keeps the answer's colour", async ({ page }) => {
    const { ids, at, name } = await startFiveOceans(page);
    const glowing = await page.evaluate(({ id, at }) => {
      const w = window as any; w.t.press("btnHint");
      const st = w.__fathom.chart.getSt(id); w.t.click(at); return st;
    }, { id: ids[0], at });
    expect(glowing).toBe("hint");
    expect(await sampleStates(page, ids, 3200)).toEqual(["ok"]);   // past the glow's own 2.6 s
    const colours = await page.evaluate(({ id, name }) => {
      const f = (window as any).__fathom;
      return { map: f.map.getFeatureState({ source: "water", id }).col, legend: f.found.get(name).col };
    }, { id: ids[0], name });
    expect(colours.map).toBe(colours.legend);
  });

  test("the glow stops on Back to atlas", async ({ page }) => {
    const { ids } = await startFiveOceans(page);
    const glowing = await page.evaluate((id) => {
      const w = window as any; w.t.press("btnHint");
      const st = w.__fathom.chart.getSt(id); w.t.press("btnBack"); return st;
    }, ids[0]);
    expect(glowing).toBe("hint");
    expect(await sampleStates(page, ids, 1500)).toEqual(["null"]);
  });

  test("repeated presses charge once", async ({ page }) => {
    await startFiveOceans(page);
    await page.evaluate(() => { for (let i = 0; i < 5; i++) (window as any).t.press("btnHint"); });
    expect((await runState(page))!.hints).toBe(1);
  });

  test("two misses bring the automatic hint, charged once", async ({ page }) => {
    await startFiveOceans(page);
    await tap(page, LAND); await tap(page, LAND);
    await expect.poll(async () => (await runState(page))!.hints).toBe(1);
  });

  test("the automatic hint is not charged after answering", async ({ page }) => {
    const { at, ids } = await startFiveOceans(page);
    // two misses start the hint's delay; the answer lands before it runs out
    await page.evaluate(({ land, at }) => { const t = (window as any).t; t.click(land); t.click(land); t.click(at); }, { land: LAND, at });
    expect(await sampleStates(page, ids, 1500)).toEqual(["ok"]);
    expect(await runState(page)).toMatchObject({ done: 1, misses: 2, hints: 0 });
  });
});

test.describe("the last life in Master", () => {
  test("no taps count after it is lost", async ({ page }) => {
    const { at, ids } = await startFiveOceans(page, "Master");
    await page.evaluate(({ land, at }) => { const t = (window as any).t; t.click(land); t.click(land); t.click(land); t.click(at); t.click(land); }, { land: LAND, at });
    await expect(page.locator("#results")).toContainText("run aground");
    expect(await runState(page)).toMatchObject({ done: 0, misses: 3, lives: 0, over: true });
    expect(await sampleStates(page, ids, 0)).not.toContain("ok");
  });

  const die = async (page: import("@playwright/test").Page) => {
    await startFiveOceans(page, "Master");
    for (let i = 0; i < 2; i++) await tap(page, LAND);
  };

  // Dying has two delays: one before the run is ended, a second before the results are shown. Leave during each.
  for (const moment of ["before the run ends", "before the results show"] as const) {
    for (const restart of [true, false]) {
      test(`${restart ? "restarting" : "leaving"} ${moment} is not undone`, async ({ page }) => {
        await die(page);
        const left = await page.evaluate(async ({ land, moment, restart }) => {
          const w = window as any, f = w.__fathom;
          w.t.click(land);
          if (moment === "before the results show") while (!f.run.over) await new Promise((r) => setTimeout(r, 10));
          const seen = { over: f.run.over, results: !document.getElementById("results")!.hidden };
          w.t.press("btnBack");
          if (restart) w.t.start("five-oceans");
          return seen;
        }, { land: LAND, moment, restart });
        expect(left).toEqual({ over: moment === "before the results show", results: false });

        // waited on the page's own clock, so a busy page cannot make this pass by being late
        await page.evaluate(() => new Promise((r) => setTimeout(r, 2500)));
        await expect(page.locator("#results")).toBeHidden();
        if (restart) {
          await playable(page);
          expect(await runState(page)).toMatchObject({ done: 0, misses: 0, lives: 3, over: false });
          await tap(page, (await currentOcean(page)).at);
          expect((await runState(page))!.done).toBe(1);
        } else {
          expect(await runState(page)).toBeNull();
          await expect(page.locator("#atlas")).not.toHaveClass(/away/);
        }
      });
    }
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  // The Pacific lies on both sides of the map's edge, so a plain min/max box of it is the whole world.
  test("the Spyglass flies to the Pacific, across the edge of the map", async ({ page }) => {
    await page.locator('.card[data-deck="five-oceans"]').click();
    await playable(page);
    await page.evaluate(() => {
      const w = window as any, r = w.__fathom.run;
      r.cur = [r.cur, ...r.queue].find((it: any) => it.label === "Pacific Ocean");
      w.t.press("btnHint");
    });
    await page.waitForFunction(() => !(window as any).__fathom.map.isMoving());
    const lng = await page.evaluate(() => (window as any).__fathom.map.getCenter().wrap().lng as number);
    expect(Math.abs(lng), `camera centred on longitude ${lng}`).toBeGreaterThan(140);
  });
});

test.describe("hatched ground is a free tap", () => {
  const cases: [string, [number, number], string][] = [
    ["jp-provinces", [-30, 20], "mid-Atlantic, off Japan"],
    ["jp-provinces", [105, 35], "China, outside Japan"],
    ["world-lakes", [-30, 20], "open sea in a lake deck"],
  ];
  for (const [deck, at, why] of cases) {
    test(`${deck}: ${why}`, async ({ page }) => {
      await page.evaluate((id) => (window as any).t.start(id), deck);
      await playable(page);
      const before = await runState(page);
      await page.evaluate((p) => (window as any).t.click(p), at);
      expect(await runState(page)).toEqual(before);
    });
  }
});
