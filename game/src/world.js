'use strict';
/* Duskwilde — the wildwood itself. One job: build the map and what stands on it. */
window.DW = window.DW || {};
DW.buildWorld = function (seed) {
  const C = DW.CFG, rng = DW.Rng(seed);
  const world = {
    trees: [], rocks: [], bushes: [], pines: [],
    fires: [], spikes: [],
    pyre: { x: C.circleX, y: C.circleY, built: false, lit: false, progress: 0 },
    fireflies: [], rain: [],
    stones: []
  };
  function farFromHubs(x, y, pad) {
    const dClear = Math.hypot(x - C.clearX, y - C.clearY);
    const dCircle = Math.hypot(x - C.circleX, y - C.circleY);
    return dClear > 190 + pad && dCircle > 130 + pad;
  }
  function scatter(n, minEdge) {
    const pts = [];
    let guard = 0;
    while (pts.length < n && guard++ < n * 60) {
      const x = rng.range(70, C.worldW - 70);
      const y = rng.range(70, C.worldH - 70);
      if (!farFromHubs(x, y, 0)) continue;
      if (pts.some(function (p) { return Math.hypot(p.x - x, p.y - y) < minEdge; })) continue;
      pts.push({ x: x, y: y });
    }
    return pts;
  }
  scatter(86, 46).forEach(function (p) {
    world.trees.push({ x: p.x, y: p.y, size: rng.range(0.85, 1.25), chops: C.treeChops, sway: rng.range(0, 6.28) });
  });
  scatter(26, 60).forEach(function (p) {
    world.rocks.push({ x: p.x, y: p.y, size: rng.range(0.8, 1.3), mines: C.rockMines, sides: rng.int(5, 7), rot: rng.range(0, 6.28) });
  });
  scatter(20, 55).forEach(function (p) {
    world.bushes.push({ x: p.x, y: p.y, size: rng.range(0.9, 1.2), picks: C.bushPicks, berries: 5 });
  });
  scatter(13, 70).forEach(function (p) {
    world.pines.push({ x: p.x, y: p.y, size: rng.range(1.0, 1.35), tapped: false, sap: 2 });
  });
  // Standing stones ring the pyre circle.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    world.stones.push({
      x: C.circleX + Math.cos(a) * 96,
      y: C.circleY + Math.sin(a) * 96,
      h: rng.range(34, 52), tilt: rng.range(-0.12, 0.12)
    });
  }
  for (let i = 0; i < 26; i++) {
    world.fireflies.push({
      x: rng.range(C.clearX - 320, C.clearX + 320),
      y: rng.range(C.clearY - 240, C.clearY + 240),
      ph: rng.range(0, 6.28), sp: rng.range(0.4, 1.1)
    });
  }
  for (let i = 0; i < 90; i++) {
    world.rain.push({ x: rng.range(0, C.viewW), y: rng.range(0, C.viewH), sp: rng.range(520, 760), len: rng.range(10, 18) });
  }
  return world;
};
// Nearest harvestable thing to a point, inside gather range. Null when none.
DW.nearestResource = function (world, x, y) {
  const C = DW.CFG;
  let best = null, bestD = C.gatherRange;
  function consider(list, kind) {
    list.forEach(function (r) {
      if (kind === 'tree' && r.chops <= 0) return;
      if (kind === 'rock' && r.mines <= 0) return;
      if (kind === 'bush' && r.picks <= 0) return;
      if (kind === 'pine' && r.sap <= 0) return;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = { kind: kind, node: r, dist: d }; }
    });
  }
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  consider(world.pines, 'pine');
  return best;
};
// Is a point inside any campfire's light?
DW.inFirelight = function (world, x, y) {
  return world.fires.some(function (f) {
    return Math.hypot(f.x - x, f.y - y) < DW.CFG.fireRadius;
  });
};
// Nearest campfire to a point, inside its light radius.
DW.nearFire = function (world, x, y) {
  let best = null, bestD = DW.CFG.fireRadius;
  world.fires.forEach(function (f) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  });
  return best;
};
