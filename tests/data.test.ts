import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { deckHasSeas, indexData } from "../src/data";
import { coverBox, distToItem, pick, pickRegion } from "../src/hit";

const rd = (f: string) => JSON.parse(fs.readFileSync(path.join(__dirname, "../public/data", f), "utf8"));
const d = indexData({ decksJson: rd("decks.json"), landGeo: rd("land.json"), bordersGeo: rd("borders.json"), waterGeo: rd("water.json"), regionsGeo: rd("regions.json"), citiesGeo: rd("cities.json") });
const idsOf = (it: any): string[] => (it.pair ? [...it.ids, ...it.pair.ids] : it.ids);

describe("decks", () => {
  it("has decks", () => expect(d.decks.length).toBeGreaterThan(40));
  it("Five Oceans has exactly five items", () => expect(d.decks.find((x) => x.id === "five-oceans")!.items.map((i) => i.label).sort()).toEqual(["Arctic Ocean", "Atlantic Ocean", "Indian Ocean", "Pacific Ocean", "Southern Ocean"]));
  for (const deck of d.decks) {
    it(`${deck.id}: items resolve to real features and labels are unique`, () => {
      expect(deck.items.length).toBeGreaterThan(0);
      const labels = deck.items.map((i) => i.label);
      expect(new Set(labels).size).toBe(labels.length);
      for (const it of deck.items) for (const id of idsOf(it)) expect(d.byId.has(id) || d.cityById.has(id), `${deck.id}: ${id}`).toBe(true);
    });
  }
  it("Japan has 47 prefectures, China 31 provinces", () => {
    expect(d.decks.find((x) => x.id === "jp-provinces")!.items.length).toBe(47);
    expect(d.decks.find((x) => x.id === "cn-provinces")!.items.length).toBe(31);
  });
});

describe("hit testing", () => {
  const top = (lng: number, lat: number) => pick(d, lng, lat, 2).cands.map((c) => c.id);
  const oceanId = (label: string) => d.decks.find((x) => x.id === "five-oceans")!.items.find((i) => i.label === label)!.ids[0];
  it("finds the right ocean", () => {
    expect(top(-35, 20)).toContain(oceanId("Atlantic Ocean"));
    expect(top(-150, 10)).toContain(oceanId("Pacific Ocean"));
    expect(top(75, -20)).toContain(oceanId("Indian Ocean"));
  });
  it("treats the Sahara as land", () => expect(pick(d, 10, 25, 2).land).toBe(true));
  it("finds the prefecture under Tokyo", () => expect(pickRegion(d, 139.7, 35.7, "jp")?.id).toBe("jp-tokyo"));
});

describe("distance to the answer", () => {
  const ocean = (label: string) => d.decks.find((x) => x.id === "five-oceans")!.items.find((i) => i.label === label)!.ids;
  it("is 0 inside the target", () => expect(distToItem(d, ocean("Atlantic Ocean"), -35, 20).km).toBe(0));
  it("is positive and finite outside", () => { const r = distToItem(d, ocean("Atlantic Ocean"), -150, 10); expect(r.km).toBeGreaterThan(1000); expect(Number.isFinite(r.km)).toBe(true); });
  it("measures city to city (Tokyo → Osaka ≈ 400 km)", () => {
    const osaka = d.cityById.get("jp-city-osaka")!;
    const r = distToItem(d, ["jp-city-tokyo"], osaka.lng, osaka.lat);
    expect(r.km).toBeGreaterThan(350); expect(r.km).toBeLessThan(450);
  });
});

describe("sea mask", () => {
  const has = (id: string) => deckHasSeas(d, d.decks.find((x) => x.id === id)!);
  it("turns on for ocean/sea/bay/strait decks", () => { for (const id of ["five-oceans", "world-seas", "world-gulfs", "world-straits", "eu-seas"]) expect(has(id), id).toBe(true); });
  it("stays off for lake, river and province decks", () => { for (const id of ["world-lakes", "great-lakes", "world-rivers", "jp-provinces", "jp-cities"]) expect(has(id), id).toBe(false); });
});

describe("coverBox", () => {
  it("leaves a single box, and boxes on one side of the map, as they are", () => {
    expect(coverBox([[10, 0, 20, 5]])).toEqual([10, 0, 20, 5]);
    expect(coverBox([[10, 0, 20, 5], [-30, -5, -10, 2]])).toEqual([-30, -5, 20, 5]);
    expect(coverBox([[-180, 66, 180, 85]])).toEqual([-180, 66, 180, 85]);
  });
  it("goes over the edge of the map when that is shorter", () => {
    expect(coverBox([[100, -60, 180, 66], [-180, -60, -67, 66]])).toEqual([100, -60, 293, 66]);
    expect(coverBox([[170, 0, 180, 1], [-180, 0, -170, 1]])).toEqual([170, 0, 190, 1]);
  });
});
