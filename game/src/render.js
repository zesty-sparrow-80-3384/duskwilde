'use strict';
/* Duskwilde — everything seen. One job: draw the world, the light, the HUD. */
window.DW = window.DW || {};
DW.Renderer = (function () {
  const C = DW.CFG, P = DW.PAL;
  let lightCv = null, lightCtx = null;
  function groundColor(phase) {
    if (phase === 'day') return P.grassDay;
    if (phase === 'dusk') return P.grassDusk;
    return P.grassNight;
  }
  function drawTree(ctx, t, time) {
    const sway = Math.sin(time * 0.7 + t.sway) * 2;
    ctx.fillStyle = P.trunk;
    ctx.fillRect(t.x - 3, t.y - 6, 6, 26);
    ctx.fillStyle = P.pine;
    ctx.beginPath();
    ctx.moveTo(t.x - 26 * t.size + sway, t.y - 4);
    ctx.lineTo(t.x + sway, t.y - 62 * t.size);
    ctx.lineTo(t.x + 26 * t.size + sway, t.y - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.pineDark;
    ctx.beginPath();
    ctx.moveTo(t.x - 18 * t.size + sway, t.y - 18);
    ctx.lineTo(t.x + sway, t.y - 52 * t.size);
    ctx.lineTo(t.x + 18 * t.size + sway, t.y - 18);
    ctx.closePath(); ctx.fill();
    if (t.chops <= 0) { // Felled: a stump and a fallen trunk.
      ctx.fillStyle = P.trunk;
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 16, 22, 7, 0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#7a5a34';
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 2, 9, 5, 0, 0, 6.29); ctx.fill();
    }
  }
  function drawRock(ctx, r) {
    ctx.save();
    ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.fillStyle = P.rockDark;
    ctx.beginPath();
    for (let i = 0; i < r.sides; i++) {
      const a = (i / r.sides) * Math.PI * 2;
      const rad = (i % 2 === 0 ? 26 : 19) * r.size;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad * 0.8;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.rock;
    ctx.beginPath();
    ctx.ellipse(-4 * r.size, -4 * r.size, 13 * r.size, 9 * r.size, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    if (r.mines <= 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 20, 10, 0, 0, 6.29); ctx.fill();
    }
  }
  function drawBush(ctx, b, time) {
    ctx.fillStyle = P.leaf;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 24 * b.size, 16 * b.size, 0, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(b.x - 12 * b.size, b.y + 5, 14 * b.size, 10 * b.size, 0, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(b.x + 12 * b.size, b.y + 5, 14 * b.size, 10 * b.size, 0, 0, 6.29); ctx.fill();
    if (b.picks > 0) {
      ctx.fillStyle = P.berry;
      for (let i = 0; i < b.berries; i++) {
        const a = (i / b.berries) * Math.PI * 2 + time * 0.1;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 14 * b.size, b.y + Math.sin(a) * 8 * b.size - 2, 3.4, 0, 6.29);
        ctx.fill();
      }
    }
  }
  function drawPine(ctx, pn) {
    ctx.fillStyle = P.trunk;
    ctx.fillRect(pn.x - 4, pn.y - 10, 8, 34);
    ctx.fillStyle = P.pineDark;
    ctx.beginPath();
    ctx.moveTo(pn.x - 30 * pn.size, pn.y - 6);
    ctx.lineTo(pn.x, pn.y - 78 * pn.size);
    ctx.lineTo(pn.x + 30 * pn.size, pn.y - 6);
    ctx.closePath(); ctx.fill();
    if (pn.sap > 0) {
      ctx.fillStyle = P.sap;
      ctx.beginPath(); ctx.arc(pn.x + 8, pn.y + 8, 4, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(pn.x - 6, pn.y + 14, 3, 0, 6.29); ctx.fill();
    }
  }
  function drawFire(ctx, f, time) {
    const fl = 1 + Math.sin(time * 9 + f.x) * 0.12;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 8, 30, 10, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = P.trunk;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(0.5); ctx.fillRect(-16, -3, 32, 6); ctx.restore();
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(-0.5); ctx.fillRect(-16, -3, 32, 6); ctx.restore();
    ctx.fillStyle = P.fireEdge;
    ctx.beginPath();
    ctx.moveTo(f.x - 16 * fl, f.y + 4);
    ctx.quadraticCurveTo(f.x - 12, f.y - 30 * fl, f.x, f.y - 38 * fl);
    ctx.quadraticCurveTo(f.x + 12, f.y - 30 * fl, f.x + 16 * fl, f.y + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.fireMid;
    ctx.beginPath();
    ctx.moveTo(f.x - 10 * fl, f.y + 4);
    ctx.quadraticCurveTo(f.x - 7, f.y - 20 * fl, f.x, f.y - 26 * fl);
    ctx.quadraticCurveTo(f.x + 7, f.y - 20 * fl, f.x + 10 * fl, f.y + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.fireCore;
    ctx.beginPath(); ctx.ellipse(f.x, f.y - 2, 5 * fl, 8 * fl, 0, 0, 6.29); ctx.fill();
  }
  function drawPyre(ctx, pyre, time) {
    ctx.fillStyle = '#6e6e75';
    ctx.beginPath(); ctx.ellipse(pyre.x, pyre.y + 14, 46, 14, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = P.trunk;
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(pyre.x, pyre.y);
      ctx.rotate((i / 7) * Math.PI * 2);
      ctx.fillRect(-3, -34, 6, 34);
      ctx.restore();
    }
    if (pyre.lit) {
      const fl = 1 + Math.sin(time * 8) * 0.15;
      ctx.fillStyle = P.fireEdge;
      ctx.beginPath();
      ctx.moveTo(pyre.x - 26 * fl, pyre.y);
      ctx.quadraticCurveTo(pyre.x - 18, pyre.y - 58 * fl, pyre.x, pyre.y - 72 * fl);
      ctx.quadraticCurveTo(pyre.x + 18, pyre.y - 58 * fl, pyre.x + 26 * fl, pyre.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.fireCore;
      ctx.beginPath(); ctx.ellipse(pyre.x, pyre.y - 12, 10 * fl, 18 * fl, 0, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = P.hudText;
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('BEACON PYRE', pyre.x, pyre.y - 52);
    }
  }
  function drawPlayer(ctx, p, time) {
    const bob = p.moving ? Math.sin(time * 10) * 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.3);
    if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(time * 30) * 0.3;
    // Cloak.
    ctx.fillStyle = P.cloak;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(15, -8, 14, 10);
    ctx.lineTo(-14, 10);
    ctx.quadraticCurveTo(-15, -8, 0, -26);
    ctx.closePath(); ctx.fill();
    // Hood and face.
    ctx.fillStyle = P.hood;
    ctx.beginPath(); ctx.arc(0, -22, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = P.skin;
    ctx.beginPath(); ctx.arc(p.facing * 3, -21, 6.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1d1410';
    ctx.beginPath(); ctx.arc(p.facing * 4 - 2, -22, 1.2, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.facing * 4 + 3, -22, 1.2, 0, 6.29); ctx.fill();
    // Hatchet, raised while swinging.
    const sw = p.swing > 0 ? (1 - p.swing) * 1.6 : 0;
    ctx.save();
    ctx.translate(p.facing * 12, -8);
    ctx.rotate(p.facing * (0.5 + sw));
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-2, -14, 4, 22);
    ctx.fillStyle = '#c9c9d2';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, -8); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Torch in the off hand.
    if (p.torchLit) {
      ctx.fillStyle = '#6b4a26';
      ctx.fillRect(-p.facing * 16 - 2, -12, 4, 16);
      ctx.fillStyle = P.fireCore;
      ctx.beginPath(); ctx.arc(-p.facing * 14, -16, 5 + Math.sin(time * 11) * 1.5, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  function drawWolf(ctx, w, time) {
    const dir = w.x < DW._px ? -1 : 1;
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.flash > 0) ctx.globalAlpha = 0.6;
    ctx.fillStyle = P.wolf;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, 6.29); ctx.fill(); // Body.
    ctx.beginPath(); ctx.arc(dir * 24, -6, 10, 0, 6.29); ctx.fill(); // Head.
    ctx.beginPath(); ctx.moveTo(dir * 20, -14); ctx.lineTo(dir * 16, -24); ctx.lineTo(dir * 24, -15); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(dir * 28, -14); ctx.lineTo(dir * 26, -24); ctx.lineTo(dir * 32, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, -2); ctx.quadraticCurveTo(-38, -10 - Math.sin(time * 6 + w.x) * 3, -34, 4); ctx.lineTo(-26, 2); ctx.closePath(); ctx.fill(); // Tail.
    // Ember eyes — the thing that tells a wolf from a rat at a glance.
    ctx.fillStyle = P.wolfEye;
    ctx.beginPath(); ctx.arc(dir * 27, -8, 2.2, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(dir * 21, -8, 2.2, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  function drawRat(ctx, r, time) {
    ctx.save();
    ctx.translate(r.x, r.y + Math.sin(time * 8 + r.ph) * 1.5);
    ctx.fillStyle = P.rat;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 6, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(9, -2, 4.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -6, 2.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#d89a9a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-9, 1); ctx.quadraticCurveTo(-18, 4, -20, -2); ctx.stroke();
    ctx.restore();
  }
  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(74,48,24,0.88)';
    ctx.strokeStyle = '#2e1d0e'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill(); ctx.stroke();
  }
  function drawHud(ctx, st) {
    const p = st.player;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // Health hearts + hunger bar, top left.
    panel(ctx, 14, 12, 218, 64);
    for (let i = 0; i < 10; i++) {
      const hx = 30 + i * 19, hy = 34;
      const full = p.hp >= (i + 1) * 10, half = !full && p.hp > i * 10;
      ctx.fillStyle = full ? P.heart : half ? '#e87a8a' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(hx + 7, hy + 8);
      ctx.bezierCurveTo(hx - 5, hy - 1, hx + 1, hy - 10, hx + 7, hy - 3);
      ctx.bezierCurveTo(hx + 13, hy - 10, hx + 19, hy - 1, hx + 7, hy + 8);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.roundRect(24, 52, 188, 10, 5); ctx.fill();
    ctx.fillStyle = P.hunger;
    ctx.beginPath(); ctx.roundRect(24, 52, 188 * (p.hunger / 100), 10, 5); ctx.fill();
    ctx.fillStyle = P.hudText; ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('HUNGER', 24, 48);
    // Day / night dial, top right.
    panel(ctx, C.viewW - 232, 12, 218, 64);
    const cx = C.viewW - 196, cy = 44, r = 22;
    ctx.fillStyle = '#1d2b45';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = P.hudText; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
    const frac = ((st.phaseT % (C.dayLen + C.duskLen + C.nightLen)) / (C.dayLen + C.duskLen + C.nightLen));
    const ang = frac * Math.PI * 2 - Math.PI / 2;
    const sx = cx + Math.cos(ang) * r, sy = cy + Math.sin(ang) * r;
    if (st.phase === 'day') {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = '#e8e4d2';
      ctx.beginPath(); ctx.arc(sx, sy, 8, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#1d2b45';
      ctx.beginPath(); ctx.arc(sx + 3, sy - 2, 7, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = P.hudText; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(st.phase === 'night' ? 'NIGHT ' + st.night : st.phase === 'dusk' ? 'DUSK' : 'DAY ' + st.night, C.viewW - 158, 40);
    ctx.font = '13px Georgia, serif';
    ctx.fillText(st.night > C.nightsToWin ? 'the pyre waits' : 'night ' + st.night + ' of ' + C.nightsToWin, C.viewW - 158, 60);
    // Objective line, top centre.
    ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(st.objective).width;
    panel(ctx, C.viewW / 2 - tw / 2 - 14, 12, tw + 28, 30);
    ctx.fillStyle = P.hudText;
    ctx.fillText(st.objective, C.viewW / 2, 33);
    ctx.textAlign = 'left';
    // Inventory slots, bottom centre.
    const items = [
      ['WOOD', p.inv.wood, '#a8763e'], ['STONE', p.inv.stone, '#9a9aa2'],
      ['BERRY', p.inv.berries, '#c23b4e'], ['SAP', p.inv.sap, '#e8b93a'],
      ['TORCH', p.inv.torches, '#ff8c2e']
    ];
    const bw = 96, gap = 8, total = items.length * bw + (items.length - 1) * gap;
    let ix = (C.viewW - total) / 2;
    items.forEach(function (it) {
      panel(ctx, ix, C.viewH - 58, bw, 46);
      ctx.fillStyle = it[2];
      ctx.beginPath(); ctx.arc(ix + 18, C.viewH - 35, 8, 0, 6.29); ctx.fill();
      ctx.fillStyle = P.hudText; ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText(it[0], ix + 32, C.viewH - 31);
      ctx.font = 'bold 16px Georgia, serif';
      ctx.fillText('x' + it[1], ix + 32, C.viewH - 14);
      ix += bw + gap;
    });
    // Repel count, bottom left.
    ctx.fillStyle = P.hudText; ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('Wolves repelled: ' + p.repels, 16, C.viewH - 18);
    ctx.fillText('Gathered: ' + p.gathered, 16, C.viewH - 38);
    // Gather progress ring over the target (world coords -> screen coords).
    if (p.gather && p.gatherProg > 0) {
      const n = p.gather.node;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(n.x - st.camX, n.y - 34 - st.camY, 14, -Math.PI / 2, -Math.PI / 2 + p.gatherProg * Math.PI * 2); ctx.stroke();
    }
    // Context hint near the player.
    if (st.hint) {
      ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'center';
      const hw = ctx.measureText(st.hint).width;
      panel(ctx, p.x - st.camX - hw / 2 - 10, p.y - st.camY - 78, hw + 20, 26);
      ctx.fillStyle = P.hudText;
      ctx.fillText(st.hint, p.x - st.camX, p.y - st.camY - 60);
      ctx.textAlign = 'left';
    }
  }
  function drawBanner(ctx, st) {
    if (!st.banner) return;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,20,0.55)';
    ctx.fillRect(0, C.viewH / 2 - 46, C.viewW, 92);
    ctx.fillStyle = st.bannerColor || '#f4e3c2';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(st.banner, C.viewW / 2, C.viewH / 2 + 6);
    ctx.font = '17px Georgia, serif';
    ctx.fillText(st.bannerSub || '', C.viewW / 2, C.viewH / 2 + 34);
    ctx.textAlign = 'left';
  }
  function drawTitle(ctx, st) {
    ctx.fillStyle = '#101c2e';
    ctx.fillRect(0, 0, C.viewW, C.viewH);
    ctx.fillStyle = '#f2d38a';
    ctx.beginPath(); ctx.arc(C.viewW - 220, 130, 52, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2e5d33';
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 130;
      ctx.beginPath();
      ctx.moveTo(x - 46, C.viewH - 190); ctx.lineTo(x, C.viewH - 330); ctx.lineTo(x + 46, C.viewH - 190);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#7ba24e';
    ctx.fillRect(0, C.viewH - 190, C.viewW, 190);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4e3c2';
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('DUSKWILDE', C.viewW / 2, 210);
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('survive three nights — light the pyre', C.viewW / 2, 252);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#d8c49a';
    ctx.fillText('WASD move · E gather · Q campfire · T craft torch · F spikes · C cook · Space hatchet', C.viewW / 2, 420);
    ctx.fillText('R eat a berry · M mute · Enter start', C.viewW / 2, 448);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillStyle = '#ffd76a';
    if (Math.floor(st.clock * 2) % 2 === 0) ctx.fillText('PRESS ENTER', C.viewW / 2, 520);
    ctx.textAlign = 'left';
  }
  function drawEnd(ctx, st) {
    const win = st.screen === 'win';
    ctx.fillStyle = win ? 'rgba(242,211,138,0.85)' : 'rgba(12,10,22,0.92)';
    ctx.fillRect(0, 0, C.viewW, C.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = win ? '#3a2a10' : '#f4e3c2';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText(win ? 'THE VALE HOLDS' : 'THE WILD CLAIMS YOU', C.viewW / 2, 300);
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText(win ? 'dawn breaks over Duskwilde' : st.player.deadCause || '', C.viewW / 2, 344);
    ctx.font = '19px Georgia, serif';
    const p = st.player;
    ctx.fillText('Nights survived: ' + Math.min(st.night, 3) + '  ·  Wolves repelled: ' + p.repels +
      '  ·  Gathered: ' + p.gathered + '  ·  Built: ' + p.crafted, C.viewW / 2, 400);
    ctx.font = 'bold 20px Georgia, serif';
    if (Math.floor(st.clock * 2) % 2 === 0) ctx.fillText('PRESS ENTER TO PLAY AGAIN', C.viewW / 2, 470);
    ctx.textAlign = 'left';
  }
  return {
    draw: function (canvas, st) {
      const ctx = canvas.getContext('2d');
      const time = st.clock;
      if (st.screen === 'title') { drawTitle(ctx, st); return; }
      if (st.screen === 'win' || st.screen === 'lose') {
        this.drawWorld(ctx, st, time);
        this.applyLight(ctx, st);
        drawEnd(ctx, st);
        return;
      }
      this.drawWorld(ctx, st, time);
      this.applyLight(ctx, st);
      drawHud(ctx, st);
      drawBanner(ctx, st);
    },
    drawWorld: function (ctx, st, time) {
      const w = st.world, p = st.player;
      DW._px = p.x;
      const camX = st.camX, camY = st.camY;
      ctx.save();
      ctx.translate(-camX, -camY);
      // Ground.
      ctx.fillStyle = groundColor(st.phase);
      ctx.fillRect(camX - 20, camY - 20, C.viewW + 40, C.viewH + 40);
      // Clearing dirt + stone circle ground.
      ctx.fillStyle = P.dirt;
      ctx.beginPath(); ctx.ellipse(C.clearX, C.clearY, 210, 150, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#5d6a72';
      ctx.beginPath(); ctx.ellipse(C.circleX, C.circleY, 130, 96, 0, 0, 6.29); ctx.fill();
      // Grass tufts for texture.
      ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const gx = ((i * 317) % C.worldW), gy = ((i * 173) % C.worldH);
        if (Math.hypot(gx - C.clearX, gy - C.clearY) < 200) continue;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 4, gy - 8); ctx.moveTo(gx + 6, gy); ctx.lineTo(gx + 10, gy - 7); ctx.stroke();
      }
      // Standing stones.
      w.stones.forEach(function (s) {
        ctx.save();
        ctx.translate(s.x, s.y); ctx.rotate(s.tilt);
        ctx.fillStyle = '#7d7d88';
        ctx.beginPath(); ctx.roundRect(-9, -s.h, 18, s.h + 8, 5); ctx.fill();
        ctx.fillStyle = '#9a9aa2';
        ctx.beginPath(); ctx.roundRect(-9, -s.h, 18, 10, 5); ctx.fill();
        ctx.restore();
      });
      drawPyre(ctx, w.pyre, time);
      w.rocks.forEach(function (r) { drawRock(ctx, r); });
      w.bushes.forEach(function (b) { drawBush(ctx, b, time); });
      w.pines.forEach(function (pn) { drawPine(ctx, pn); });
      w.trees.forEach(function (t) { drawTree(ctx, t, time); });
      // Spike walls.
      w.spikes.forEach(function (s) {
        ctx.fillStyle = '#8a6b45';
        for (let k = -1; k <= 1; k++) {
          ctx.save();
          ctx.translate(s.x + k * 14, s.y);
          ctx.rotate(k * 0.18);
          ctx.beginPath(); ctx.moveTo(-4, 10); ctx.lineTo(0, -18); ctx.lineTo(4, 10); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      });
      w.fires.forEach(function (f) { drawFire(ctx, f, time); });
      // Rats by day, wolves by night.
      if (st.phase === 'day') st.rats.forEach(function (r) { drawRat(ctx, r, time); });
      st.wolves.forEach(function (wo) { drawWolf(ctx, wo, time); });
      drawPlayer(ctx, p, time);
      // Fireflies at dusk.
      if (st.phase === 'dusk') {
        w.fireflies.forEach(function (f) {
          const a = 0.35 + 0.35 * Math.sin(time * 2 + f.ph);
          ctx.fillStyle = 'rgba(255,230,140,' + Math.max(0, a).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(f.x + Math.sin(time * f.sp + f.ph) * 14, f.y + Math.cos(time * f.sp * 0.8 + f.ph) * 10, 2.4, 0, 6.29);
          ctx.fill();
        });
      }
      ctx.restore();
      // Rain on night 2.
      if (st.phase === 'night' && st.night === 2) {
        ctx.strokeStyle = 'rgba(180,200,230,0.4)'; ctx.lineWidth = 1.5;
        w.rain.forEach(function (drop) {
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - 4, drop.y + drop.len);
          ctx.stroke();
        });
      }
    },
    applyLight: function (ctx, st) {
      const Cfg = DW.CFG;
      if (!lightCv) {
        lightCv = document.createElement('canvas');
        lightCv.width = Cfg.viewW; lightCv.height = Cfg.viewH;
        lightCtx = lightCv.getContext('2d');
      }
      let alpha = 0;
      if (st.phase === 'dusk') alpha = 0.22;
      if (st.phase === 'night') alpha = 0.58;
      if (st.screen === 'win') alpha = 0.08; // Dawn after the pyre.
      if (alpha <= 0) return;
      lightCtx.clearRect(0, 0, Cfg.viewW, Cfg.viewH);
      lightCtx.globalCompositeOperation = 'source-over';
      lightCtx.fillStyle = 'rgba(8,14,42,' + alpha + ')';
      lightCtx.fillRect(0, 0, Cfg.viewW, Cfg.viewH);
      lightCtx.globalCompositeOperation = 'destination-out';
      function punch(x, y, r) {
        const g = lightCtx.createRadialGradient(x, y, 10, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = g;
        lightCtx.beginPath(); lightCtx.arc(x, y, r, 0, 6.29); lightCtx.fill();
      }
      const p = st.player;
      st.world.fires.forEach(function (f) { punch(f.x - st.camX, f.y - st.camY, Cfg.fireRadius + 30); });
      if (st.world.pyre.lit) punch(st.world.pyre.x - st.camX, st.world.pyre.y - st.camY, 260);
      if (p.torchLit) punch(p.x - st.camX, p.y - st.camY, Cfg.torchRadius + 24);
      punch(p.x - st.camX, p.y - st.camY, 70); // A little sight of the warden always.
      ctx.drawImage(lightCv, 0, 0);
      // Warm glow pools on top of the dark.
      ctx.globalCompositeOperation = 'lighter';
      function glow(x, y, r, color) {
        const g = ctx.createRadialGradient(x, y, 6, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
      }
      st.world.fires.forEach(function (f) { glow(f.x - st.camX, f.y - st.camY, Cfg.fireRadius, 'rgba(255,140,40,0.20)'); });
      if (st.world.pyre.lit) glow(st.world.pyre.x - st.camX, st.world.pyre.y - st.camY, 260, 'rgba(255,170,60,0.25)');
      if (p.torchLit) glow(p.x - st.camX, p.y - st.camY, Cfg.torchRadius, 'rgba(255,150,50,0.16)');
      ctx.globalCompositeOperation = 'source-over';
    }
  };
})();
