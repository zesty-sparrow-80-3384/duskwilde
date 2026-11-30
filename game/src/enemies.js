'use strict';
/* Duskwilde — what hunts you. One job: wolves at night, rats by day. */
window.DW = window.DW || {};
DW.newRat = function (rng, world) {
  return {
    x: rng.range(300, DW.CFG.worldW - 300), y: rng.range(300, DW.CFG.worldH - 300),
    dir: rng.range(0, 6.28), speed: rng.range(28, 46),
    pause: rng.range(0, 2), ph: rng.range(0, 6.28)
  };
};
DW.updateRats = function (st, dt) {
  const C = DW.CFG, p = st.player;
  st.rats.forEach(function (r) {
    if (r.pause > 0) { r.pause -= dt; return; }
    const d = Math.hypot(p.x - r.x, p.y - r.y);
    if (d < 120) { // Flee the warden.
      r.dir = Math.atan2(r.y - p.y, r.x - p.x);
    } else if (st.rng.chance(dt * 0.25)) {
      r.dir = st.rng.range(0, 6.28);
    }
    r.x = Math.max(30, Math.min(C.worldW - 30, r.x + Math.cos(r.dir) * r.speed * dt));
    r.y = Math.max(30, Math.min(C.worldH - 30, r.y + Math.sin(r.dir) * r.speed * dt));
    if (st.rng.chance(dt * 0.08)) r.pause = st.rng.range(0.5, 2.5);
  });
};
// Wolves arrive at the treeline when night falls and hunt the warden.
DW.spawnWolves = function (st) {
  const C = DW.CFG;
  const count = 2 + st.night; // Night 1: 3, night 2: 4, night 3: 5.
  const cx = C.clearX, cy = C.clearY;
  for (let i = 0; i < count; i++) {
    const a = st.rng.range(0, Math.PI * 2);
    const r = st.rng.range(430, 560);
    st.wolves.push({
      x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r,
      hp: C.wolfHp, biteCd: 0, flash: 0, stun: 0,
      circleDir: st.rng.chance(0.5) ? 1 : -1,
      circleA: a, speedJit: st.rng.range(0.9, 1.12)
    });
  }
  DW.Sfx.howl();
};
DW.updateWolves = function (st, dt) {
  const C = DW.CFG, p = st.player;
  const lit = DW.inFirelight(st.world, p.x, p.y) || DW.playerLightRadius(p) > 0;
  st.wolves = st.wolves.filter(function (w) { return w.hp > 0; });
  st.wolves.forEach(function (w) {
    if (w.flash > 0) w.flash -= dt;
    if (w.stun > 0) { w.stun -= dt; return; }
    if (w.biteCd > 0) w.biteCd -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const fireD = DW.nearFire(st.world, w.x, w.y);
    const fireDist = fireD ? Math.hypot(fireD.x - w.x, fireD.y - w.y) : 9999;
    const torchD = p.torchLit ? Math.hypot(p.x - w.x, p.y - w.y) : 9999;
    // Wolves will not step into lit ground: circle the light's edge instead.
    const blockedByFire = fireDist < C.fireRadius + 6;
    const blockedByTorch = torchD < C.torchRadius + 6;
    if (blockedByFire || blockedByTorch) {
      const cx = blockedByFire ? fireD.x : p.x;
      const cy = blockedByFire ? fireD.y : p.y;
      const edge = (blockedByFire ? C.fireRadius : C.torchRadius) + 14;
      w.circleA += w.circleDir * dt * 0.55;
      const tx = cx + Math.cos(w.circleA) * edge;
      const ty = cy + Math.sin(w.circleA) * edge;
      const td = Math.hypot(tx - w.x, ty - w.y) || 1;
      w.x += ((tx - w.x) / td) * C.wolfSpeed * 0.6 * dt;
      w.y += ((ty - w.y) / td) * C.wolfSpeed * 0.6 * dt;
      return;
    }
    // Spike walls break one charge, then snap.
    let blocked = false;
    st.world.spikes.forEach(function (s) {
      if (s.hp <= 0) return;
      if (Math.hypot(s.x - w.x, s.y - w.y) < 34) {
        s.hp = 0;
        w.stun = 1.4;
        const kd = Math.hypot(w.x - p.x, w.y - p.y) || 1;
        w.x += ((w.x - p.x) / kd) * 70;
        w.y += ((w.y - p.y) / kd) * 70;
        blocked = true;
      }
    });
    if (blocked) return;
    st.world.spikes = st.world.spikes.filter(function (s) { return s.hp > 0; });
    if (lit && d > 200) {
      // The warden is safe in the light and far away: prowl closer, warily.
      w.x += ((p.x - w.x) / d) * C.wolfSpeed * 0.45 * w.speedJit * dt;
      w.y += ((p.y - w.y) / d) * C.wolfSpeed * 0.45 * w.speedJit * dt;
      return;
    }
    // Hunt.
    w.x += ((p.x - w.x) / (d || 1)) * C.wolfSpeed * w.speedJit * dt;
    w.y += ((p.y - w.y) / (d || 1)) * C.wolfSpeed * w.speedJit * dt;
    if (d < 30 && w.biteCd <= 0) {
      w.biteCd = C.wolfBiteCd;
      DW.hurtPlayer(st, p, C.wolfDamage, 'torn down by shadow-wolves');
    }
  });
};
