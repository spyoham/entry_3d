// Everything that is made when the work is built (bake.mjs runs this in Node: plain JavaScript, but
// the work's lists count from 1 here as they do in it). The old town first, exactly as it was in v0.3
// (scene.js, site.js, beach.js ..), then what v0.4 has added: gen/east.js, land.js, places.js.
const genInfo = {};
function genAll() {
  genCity();
  const n0 = np;
  nOwn = NOWN;
  genEast();
  const n1 = np;
  genLand();
  genPlaces();
  genWoods();
  landDone();
  roadCells();
  Object.assign(genInfo, { town: n0, east: n1 - n0, places: np - n1, instances: ni, loose: nLo, gems: nGem });
}
// which road segments touch each cell of the grid: RGN how many, RGI which, cell after cell
function roadCells() {
  const at = Array.from({ length: NCELL }, () => []), cl = (v) => Math.min(GW - 1, Math.max(0, Math.floor(v / CS)));
  for (let s = 1; s <= nRs; s++) {
    const w = RSW[s] + 0.5, dx = RTX[s] - RSX[s], dz = RTZ[s] - RSZ[s], l2 = dx * dx + dz * dz;
    for (let j = cl(Math.min(RSZ[s], RTZ[s]) - w); j <= cl(Math.max(RSZ[s], RTZ[s]) + w); j++) for (let i = cl(Math.min(RSX[s], RTX[s]) - w); i <= cl(Math.max(RSX[s], RTX[s]) + w); i++) {
      const x = i * CS + 4 - RSX[s], z = j * CS + 4 - RSZ[s], t = Math.min(1, Math.max(0, (x * dx + z * dz) / l2));
      if (Math.hypot(x - dx * t, z - dz * t) < w + 5.7) at[j * GW + i].push(s);
    }
  }
  for (const a of at) { RGN.push(a.length); for (const s of a) RGI.push(s); }
}
