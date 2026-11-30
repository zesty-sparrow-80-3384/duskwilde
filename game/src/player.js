'use strict';
/* Duskwilde — the warden. One job: move, gather, craft, fight, hunger, health. */
window.DW = window.DW || {};
DW.newPlayer = function () {
  return {
    x: DW.CFG.clearX, y: DW.CFG.clearY + 40,
    vx: 0, vy: 0, facing: 1, moving: false,
    hp: 100, hunger: 100,
    inv: { wood: 0, stone: 0, berries: 0, sap: 0, torches: 0 },
    torchTime: 0, torchLit: false,
    swing: 0, swingCd: 0, swingHitDone: false,
    gather: null, gatherProg: 0,
    repels: 0, gathered: 0, crafted: 0,
    deadCause: null, hurtFlash: 0
  };
};
DW.playerLightRadius = function (p) {
  return p.torchLit && p.torchTime > 0 ? DW.CFG.torchRadius : 0;
};
DW.tryCraftFire = function (st, p) {
  const c = DW.CFG.fireCost;
  if (p.inv.wood < c.wood || p.inv.stone < c.stone) return 'need';
  if (DW.inFirelight(st.world, p.x, p.y)) return 'close';
  p.inv.wood -= c.wood; p.inv.stone -= c.stone;
  st.world.fires.push({ x: p.x, y: p.y, born: st.clock });
  p.crafted++;
  return 'ok';
};
DW.tryCraftTorch = function (p) {
  const c = DW.CFG.torchCost;
  if (p.inv.wood < c.wood || p.inv.sap < c.sap) return 'need';
  p.inv.wood -= c.wood; p.inv.sap -= c.sap;
  p.inv.torches++;
  p.crafted++;
  return 'ok';
};
DW.tryLightTorch = function (p) {
  if (p.torchLit) return 'lit';
  if (p.inv.torches < 1) return 'need';
  p.inv.torches--;
  p.torchLit = true;
  p.torchTime = DW.CFG.torchLife;
  return 'ok';
};
DW.tryPlaceSpikes = function (st, p) {
  const c = DW.CFG.spikeCost;
  if (p.inv.wood < c.wood) return 'need';
  p.inv.wood -= c.wood;
  st.world.spikes.push({ x: p.x + p.facing * 34, y: p.y, hp: 1 });
  p.crafted++;
  return 'ok';
};
DW.tryCookMeal = function (st, p) {
  const c = DW.CFG.mealCost;
  if (!DW.nearFire(st.world, p.x, p.y)) return 'nofire';
  if (p.inv.berries < c.berries) return 'need';
  p.inv.berries -= c.berries;
  p.hunger = Math.min(100, p.hunger + DW.CFG.mealHunger);
  p.hp = Math.min(100, p.hp + DW.CFG.mealHeal);
  return 'ok';
};
DW.tryEatBerry = function (p) {
  if (p.inv.berries < 1) return 'need';
  p.inv.berries--;
  p.hunger = Math.min(100, p.hunger + DW.CFG.rawBerryHunger);
  return 'ok';
};
DW.tryLightPyre = function (st, p) {
  const c = DW.CFG.pyreCost, pyre = st.world.pyre;
  if (Math.hypot(p.x - pyre.x, p.y - pyre.y) > 130) return 'far';
  if (pyre.lit) return 'lit';
  if (p.inv.wood < c.wood || p.inv.stone < c.stone) return 'need';
  p.inv.wood -= c.wood; p.inv.stone -= c.stone;
  pyre.lit = true;
  return 'ok';
};
DW.hurtPlayer = function (st, p, dmg, cause) {
  if (p.hp <= 0) return;
  p.hp -= dmg;
  p.hurtFlash = 0.35;
  DW.Sfx.hit();
  if (p.hp <= 0) {
    p.hp = 0;
    p.deadCause = cause;
    st.screen = 'lose';
  }
};
DW.updatePlayer = function (st, keys, dt) {
  const C = DW.CFG, p = st.player;
  if (p.hp <= 0) return;
  // Movement (WASD / arrows).
  let mx = 0, my = 0;
  if (keys.has('arrowleft') || keys.has('a')) mx -= 1;
  if (keys.has('arrowright') || keys.has('d')) mx += 1;
  if (keys.has('arrowup') || keys.has('w')) my -= 1;
  if (keys.has('arrowdown') || keys.has('s')) my += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  p.moving = (mx !== 0 || my !== 0);
  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  p.x = Math.max(24, Math.min(C.worldW - 24, p.x + mx * C.playerSpeed * dt));
  p.y = Math.max(24, Math.min(C.worldH - 24, p.y + my * C.playerSpeed * dt));
  // Hunger drains; empty hunger eats health.
  p.hunger = Math.max(0, p.hunger - C.hungerDrain * dt);
  if (p.hunger <= 0) DW.hurtPlayer(st, p, C.starveDrain * dt, 'starved in the dark');
  // Firelight warms and slowly heals.
  if (DW.inFirelight(st.world, p.x, p.y) && p.hp > 0) {
    p.hp = Math.min(100, p.hp + C.fireHeal * dt);
  }
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  // Torch burns down.
  if (p.torchLit) {
    p.torchTime -= dt;
    if (p.torchTime <= 0) { p.torchLit = false; p.torchTime = 0; }
  }
  // Hatchet swing timing.
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swing > 0) p.swing -= dt * 2.4;
  // Gathering: hold E near a resource.
  const target = DW.nearestResource(st.world, p.x, p.y);
  if (keys.has('e') && target && p.swingCd <= 0) {
    if (!p.gather || p.gather.node !== target.node) { p.gather = target; p.gatherProg = 0; }
    const need = target.kind === 'tree' ? C.chopTime : target.kind === 'rock' ? C.mineTime
      : target.kind === 'bush' ? C.pickTime : C.tapTime;
    p.gatherProg += dt / need;
    if (p.gatherProg >= 1) {
      p.gatherProg = 0;
      const node = target.node;
      if (target.kind === 'tree') { node.chops--; p.inv.wood += C.chopYield; }
      if (target.kind === 'rock') { node.mines--; p.inv.stone += C.mineYield; }
      if (target.kind === 'bush') { node.picks--; node.berries -= 2; p.inv.berries += C.pickYield; }
      if (target.kind === 'pine') { node.sap -= C.tapYield; node.tapped = true; p.inv.sap += C.tapYield; }
      p.gathered += 1;
      DW.Sfx.pickup();
    }
  } else {
    p.gather = null; p.gatherProg = 0;
  }
};
DW.swingHatchet = function (st) {
  const p = st.player;
  if (p.swingCd > 0 || p.hp <= 0) return;
  p.swing = 1; p.swingCd = 0.45; p.swingHitDone = false;
  DW.Sfx.chop();
};
DW.resolveSwing = function (st) {
  const p = st.player;
  if (p.swing <= 0.45 || p.swingHitDone) return;
  p.swingHitDone = true;
  const C = DW.CFG;
  const hx = p.x + p.facing * 40, hy = p.y;
  st.wolves.forEach(function (w) {
    if (w.hp <= 0) return;
    const d = Math.hypot(w.x - hx, w.y - hy);
    const ang = Math.abs(Math.atan2(w.y - p.y, w.x - p.x) - (p.facing > 0 ? 0 : Math.PI));
    if (d < C.hatchetRange + 22 && ang < C.hatchetArc) {
      w.hp -= C.hatchetDamage;
      const kd = Math.hypot(w.x - p.x, w.y - p.y) || 1;
      w.x += ((w.x - p.x) / kd) * 90;
      w.y += ((w.y - p.y) / kd) * 90;
      w.flash = 0.3; w.stun = 0.5;
      if (w.hp <= 0) {
        p.repels++;
        DW.Sfx.howl();
      }
    }
  });
};
