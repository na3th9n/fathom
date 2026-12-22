// Boundaries between the five oceans. Keep in sync with OCEANS in tools/build-data.mjs.
// The lines are drawn under the land layer, so only the stretches across open water show.
const rings: number[][][] = [
  [[-180, 66], [180, 66], [180, 85], [-180, 85]],
  [[-180, -85], [180, -85], [180, -60], [-180, -60]],
  [[20, 66], [20, -60], [-67, -60], [-67, -56], [-77, 8], [-83, 9], [-83, 15], [-90, 18], [-98, 20], [-98, 66]],
  [[20, -60], [147, -60], [147, -12], [120, -12], [105, -6], [100, 6], [97, 25], [20, 25]],
  [[147, -60], [180, -60], [180, 66], [100, 66], [100, 6], [105, -6], [120, -12], [147, -12]],
  [[-180, -60], [-67, -60], [-67, -56], [-77, 8], [-83, 9], [-83, 15], [-90, 18], [-98, 20], [-98, 66], [-180, 66]],
];
export const oceanLines = (): any => {
  const seen = new Set<string>(), coordinates: number[][][] = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if (Math.abs(a[0]) === 180 && a[0] === b[0]) continue; // the antimeridian is not a coastline
    const k = [a, b].map((p) => p.join(",")).sort().join("|");
    if (seen.has(k)) continue; seen.add(k); coordinates.push([a, b]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates } };
};
