import { expect, type Page } from "@playwright/test";

/** A point inside each ocean of the Five Oceans deck, and two on dry land. */
export const OCEANS: Record<string, [number, number]> = {
  "Pacific Ocean": [-150, 10], "Atlantic Ocean": [-35, 20], "Indian Ocean": [75, -20], "Arctic Ocean": [60, 76], "Southern Ocean": [0, -62],
};
export const LAND: [number, number] = [20, 15];

/** Errors thrown by the page. Every test should end with this list empty. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/**
 * Opens the game and installs `window.t`: synchronous helpers, so that several taps can happen inside one
 * `page.evaluate`, before any of the game's delayed callbacks get a chance to run.
 */
export async function openGame(page: Page, path = "/") {
  await page.goto(path);
  await page.waitForFunction(() => (window as any).__fathom && !document.getElementById("loading"));
  await page.evaluate(() => {
    const w = window as any, f = w.__fathom;
    w.t = {
      /** the game's own click path (see tests/smoke-browser.js) */
      click([lng, lat]: [number, number]) {
        const cv = f.map.getCanvas(), p = f.map.project([lng, lat]), b = cv.getBoundingClientRect();
        const o = { clientX: b.left + p.x, clientY: b.top + p.y, bubbles: true };
        for (const type of ["mousedown", "mouseup", "click"]) cv.dispatchEvent(new MouseEvent(type, o));
      },
      press: (id: string) => document.getElementById(id)!.click(),
      start: (id: string) => (document.querySelector(`.card[data-deck="${id}"]`) as HTMLElement).click(),
    };
  });
}

/** Waits until the run takes taps again and the camera is still. */
export async function playable(page: Page) {
  await page.waitForFunction(() => { const f = (window as any).__fathom; return f.run && !f.run.over && !f.run.locked && f.run.cur && !f.map.isMoving(); });
}

export async function startFiveOceans(page: Page, mode: "Learn" | "Master" = "Learn") {
  await page.locator(`#mode${mode}`).click();
  await page.locator('.card[data-deck="five-oceans"]').click();
  await playable(page);
  return currentOcean(page);
}

export async function currentOcean(page: Page) {
  const { name, ids } = await page.evaluate(() => { const c = (window as any).__fathom.run.cur; return { name: c.label as string, ids: c.ids as string[] }; });
  expect(Object.keys(OCEANS)).toContain(name);
  return { name, ids, at: OCEANS[name] };
}

export const tap = (page: Page, at: [number, number]) => page.evaluate((p) => (window as any).t.click(p), at);
export const runState = (page: Page) => page.evaluate(() => {
  const r = (window as any).__fathom.run;
  return r && { done: r.done as number, misses: r.misses as number, hints: r.hints as number, lives: r.lives as number, over: r.over as boolean };
});

/** Reads the map state of `ids` every 100 ms for `ms`, and returns every distinct value seen. */
export const sampleStates = (page: Page, ids: string[], ms: number) => page.evaluate(async ({ ids, ms }) => {
  const f = (window as any).__fathom, seen = new Set<string>(), end = performance.now() + ms;
  do {
    for (const id of ids) seen.add(String(f.chart.getSt(id)));
    await new Promise((r) => setTimeout(r, 100));
  } while (performance.now() < end);
  return [...seen];
}, { ids, ms });
