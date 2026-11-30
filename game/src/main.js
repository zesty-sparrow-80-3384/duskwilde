'use strict';
/* Duskwilde — the loop. One job: states, clock, input, camera, the ?shot= scenes. */
window.DW = window.DW || {};
DW.newState = function () {
  const C = DW.CFG;
  return {
    screen: 'title',
    clock: 0,
    phase: 'day',
    phaseT: 0,
    night: 1,
    world: DW.buildWorld(C.seed),
    player: DW.newPlayer(),
    wolves: [],
    rats: [],
    rng: DW.Rng(C.seed + 7),
    camX: 0, camY: 0,
    objective: 'Gather wood and stone before dark',
    hint: '',
    banner: '', bannerSub: '', bannerColor: '',
    bannerT: 0,
    frozen: false
  };
};
DW.phaseOf = function (st) {
  const C = DW.CFG;
  const cycle = C.dayLen + C.duskLen + C.nightLen;
  const t = st.phaseT % cycle;
  if (t < C.dayLen) return 'day';
  if (t < C.dayLen + C.duskLen) return 'dusk';
  return 'night';
};
DW.objectiveFor = function (st) {
  const p = st.player;
  if (st.night > DW.CFG.nightsToWin) return 'Light the Beacon Pyre at the stone circle';
  if (st.phase === 'night') return 'Night ' + st.night + ' — hold the firelight';
  if (st.phase === 'dusk') return 'Night falls — get back to the fire';
  return 'Night ' + st.night + ' — gather wood before dark';
};
DW.hintFor = function (st) {
  const p = st.player, w = st.world;
  if (st.screen !== 'play') return '';
  if (st.night > DW.CFG.nightsToWin) {
    const pyre = w.pyre;
    if (Math.hypot(p.x - pyre.x, p.y - pyre.y) < 130) {
      return (p.inv.wood >= 10 && p.inv.stone >= 6) ? 'Press B — light the pyre' : 'Need 10 wood + 6 stone for the pyre';
    }
    return 'Reach the stone circle';
  }
  const near = DW.nearestResource(w, p.x, p.y);
  if (near) {
    const verb = near.kind === 'tree' ? 'Chop' : near.kind === 'rock' ? 'Mine' : near.kind === 'bush' ? 'Pick' : 'Tap';
    return 'Hold E — ' + verb + ' (' + near.kind + ')';
  }
  if (DW.nearFire(w, p.x, p.y) && p.inv.berries >= 3) return 'Press C — cook a meal (3 berries)';
  if (p.inv.wood >= 8 && p.inv.stone >= 4 && w.fires.length === 0) return 'Press Q — build a campfire';
  return '';
};
DW.setBanner = function (st, text, sub, color) {
  st.banner = text; st.bannerSub = sub || ''; st.bannerColor = color || '#f4e3c2';
  st.bannerT = 3.2;
};
DW.advanceClock = function (st, dt) {
  const C = DW.CFG;
  st.phaseT += dt;
  const phase = DW.phaseOf(st);
  if (phase !== st.phase) {
    if (phase === 'dusk') {
      DW.setBanner(st, 'DUSK FALLS', 'the wolves are coming — get to the fire', '#ff9a4a');
      DW.Sfx.howl();
    }
    if (phase === 'night') {
      DW.spawnWolves(st);
      DW.setBanner(st, 'NIGHT ' + st.night, 'stay in the light', '#c9d4ff');
    }
    if (phase === 'day' && st.phase === 'night') {
      // A night survived.
      st.wolves = [];
      st.night++;
      if (st.night > C.nightsToWin) {
        DW.setBanner(st, 'DAWN — THREE NIGHTS HELD', 'light the Beacon Pyre', '#ffd76a');
      } else {
        DW.setBanner(st, 'DAWN — NIGHT ' + (st.night - 1) + ' SURVIVED', 'gather, rebuild, rest', '#ffd76a');
      }
      // Bushes fruit again at dawn.
      st.world.bushes.forEach(function (b) { b.picks = C.bushPicks; b.berries = 5; });
    }
    st.phase = phase;
  }
  if (st.bannerT > 0) {
    st.bannerT -= dt;
    if (st.bannerT <= 0) { st.banner = ''; st.bannerSub = ''; }
  }
  st.objective = DW.objectiveFor(st);
  st.hint = DW.hintFor(st);
};
DW.updateCamera = function (st) {
  const C = DW.CFG, p = st.player;
  st.camX = Math.max(0, Math.min(C.worldW - C.viewW, p.x - C.viewW / 2));
  st.camY = Math.max(0, Math.min(C.worldH - C.viewH, p.y - C.viewH / 2));
};
DW.startGame = function (st) {
  const fresh = DW.newState();
  fresh.screen = 'play';
  return fresh;
};
DW.boot = function () {
  const canvas = document.getElementById('game');
  canvas.width = DW.CFG.viewW;
  canvas.height = DW.CFG.viewH;
  let st = DW.newState();
  const keys = new Set();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  // Rats roam from the first day.
  for (let i = 0; i < DW.CFG.ratCount; i++) st.rats.push(DW.newRat(st.rng, st.world));
  function keyName(e) { return e.key.toLowerCase(); }
  window.addEventListener('keydown', function (e) {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    DW.Sfx.unlock();
    if (k === 'enter') {
      if (st.screen === 'title' || st.screen === 'win' || st.screen === 'lose') {
        st = DW.startGame(st);
        for (let i = 0; i < DW.CFG.ratCount; i++) st.rats.push(DW.newRat(st.rng, st.world));
      }
      return;
    }
    if (st.screen !== 'play' || st.frozen) return;
    keys.add(k);
    if (k === ' ') DW.swingHatchet(st);
    if (k === 'q') { if (DW.tryCraftFire(st, st.player) === 'ok') DW.Sfx.craft(); }
    if (k === 't') {
      const r = DW.tryCraftTorch(st.player);
      if (r === 'ok') DW.Sfx.craft();
      else if (DW.tryLightTorch(st.player) === 'ok') DW.Sfx.craft();
    }
    if (k === 'f') { if (DW.tryPlaceSpikes(st, st.player) === 'ok') DW.Sfx.craft(); }
    if (k === 'c') { if (DW.tryCookMeal(st, st.player) === 'ok') DW.Sfx.craft(); }
    if (k === 'r') { if (DW.tryEatBerry(st.player) === 'ok') DW.Sfx.pickup(); }
    if (k === 'b') {
      if (DW.tryLightPyre(st, st.player) === 'ok') {
        DW.Sfx.win();
        st.screen = 'win';
      }
    }
    if (k === 'm') DW.Sfx.toggleMute();
  });
  window.addEventListener('keyup', function (e) { keys.delete(keyName(e)); });
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    st.clock += dt;
    if (st.screen === 'play' && !st.frozen) {
      DW.advanceClock(st, dt);
      DW.updatePlayer(st, keys, dt);
      DW.resolveSwing(st);
      DW.updateRats(st, dt);
      if (st.phase === 'night') DW.updateWolves(st, dt);
      // Rain falls on night 2.
      if (st.phase === 'night' && st.night === 2) {
        st.world.rain.forEach(function (d) {
          d.y += d.sp * dt;
          if (d.y > DW.CFG.viewH) { d.y = -20; d.x = (d.x + 137) % DW.CFG.viewW; }
        });
      }
    }
    DW.updateCamera(st);
    DW._state = st; // Debug hook for the playtest harness; harmless in play.
    DW.Renderer.draw(canvas, st);
  }
  if (shot) {
    DW.stageShot(st, shot);
    st.frozen = true;
    DW.updateCamera(st);
    DW.Renderer.draw(canvas, st);
    document.title = 'Duskwilde — shot ' + shot;
    return;
  }
  requestAnimationFrame(frame);
};
document.addEventListener('DOMContentLoaded', DW.boot);
