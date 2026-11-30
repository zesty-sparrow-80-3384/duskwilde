'use strict';
/* Duskwilde — screenshot staging. One job: freeze a deterministic scene per shot. */
window.DW = window.DW || {};
// Every shot is staged from fixed numbers, never from the live RNG stream,
// so the same ?shot= always renders the same frame.
DW.stageShot = function (st, name) {
  const C = DW.CFG, p = st.player, w = st.world;
  st.screen = 'play';
  st.rats = [];
  st.wolves = [];
  if (name === 'day') {
    st.phase = 'day'; st.phaseT = 30; st.night = 1;
    p.x = C.clearX - 60; p.y = C.clearY + 30;
    p.inv = { wood: 4, stone: 2, berries: 3, sap: 0, torches: 0 };
    p.gathered = 7;
    // The warden mid-chop: put a fresh tree right beside them.
    w.trees.push({ x: p.x + 44, y: p.y - 10, size: 1.1, chops: 2, sway: 1.2 });
    w.bushes.push({ x: p.x + 150, y: p.y + 90, size: 1.0, picks: 2, berries: 5 });
    w.rocks.push({ x: p.x - 140, y: p.y + 80, size: 1.0, mines: 4, sides: 6, rot: 0.4 });
    p.gather = { kind: 'tree', node: w.trees[w.trees.length - 1], dist: 40 };
    p.gatherProg = 0.62;
    st.objective = 'Night 1 — gather wood before dark';
    st.hint = 'Hold E — Chop (tree)';
  }
  if (name === 'build') {
    st.phase = 'day'; st.phaseT = 62; st.night = 1;
    p.x = C.clearX + 40; p.y = C.clearY + 60;
    p.inv = { wood: 12, stone: 7, berries: 6, sap: 2, torches: 1 };
    p.torchLit = true; p.torchTime = 32;
    p.gathered = 18; p.crafted = 3;
    w.fires.push({ x: C.clearX - 40, y: C.clearY + 20, born: 0 });
    w.spikes.push({ x: C.clearX + 120, y: C.clearY + 90, hp: 1 });
    w.spikes.push({ x: C.clearX + 148, y: C.clearY + 90, hp: 1 });
    w.pyre.progress = 0;
    st.objective = 'Night 1 — gather wood before dark';
    st.hint = 'Campfire lit — spikes up, torch in hand';
  }
  if (name === 'night') {
    st.phase = 'night'; st.phaseT = C.dayLen + C.duskLen + 22; st.night = 2;
    p.x = C.clearX; p.y = C.clearY;
    p.hp = 78; p.hunger = 61;
    p.inv = { wood: 9, stone: 5, berries: 4, sap: 1, torches: 0 };
    p.repels = 3; p.gathered = 31; p.crafted = 4;
    p.swing = 0.6; p.swingCd = 0; // Mid-swing: the hatchet answers the wolves.
    w.fires.push({ x: C.clearX, y: C.clearY + 46, born: 0 });
    w.spikes.push({ x: C.clearX - 150, y: C.clearY - 60, hp: 1 });
    w.spikes.push({ x: C.clearX - 122, y: C.clearY - 60, hp: 1 });
    w.spikes.push({ x: C.clearX - 94, y: C.clearY - 60, hp: 1 });
    // Three shadow-wolves at the dark edge of the firelight.
    const edge = C.fireRadius + 26;
    [[-0.6, 1], [0.5, -1], [1.9, 1]].forEach(function (cfg, i) {
      const a = cfg[0];
      st.wolves.push({
        x: C.clearX + Math.cos(a) * edge, y: C.clearY + 46 + Math.sin(a) * edge,
        hp: C.wolfHp, biteCd: 0, flash: i === 1 ? 0.3 : 0, stun: 0,
        circleDir: cfg[1], circleA: a, speedJit: 1
      });
    });
    st.objective = 'Night 2 — hold the firelight';
    st.hint = '';
  }
  if (name === 'win') {
    st.phase = 'day'; st.phaseT = 4; st.night = 4;
    st.screen = 'win';
    p.x = C.circleX - 60; p.y = C.circleY + 90;
    p.hp = 64; p.hunger = 52;
    p.inv = { wood: 2, stone: 1, berries: 2, sap: 0, torches: 0 };
    p.repels = 11; p.gathered = 58; p.crafted = 9;
    w.pyre.lit = true;
    w.fires.push({ x: C.clearX, y: C.clearY + 46, born: 0 });
    st.objective = 'Light the Beacon Pyre at the stone circle';
    st.hint = '';
  }
  DW.updateCamera(st);
};
