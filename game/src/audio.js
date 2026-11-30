'use strict';
/* Duskwilde — small sounds. One job: WebAudio bleeps, mute-safe, no files. */
window.DW = window.DW || {};
DW.Sfx = (function () {
  let ctx = null, muted = false;
  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ac();
    if (!c) return;
    try {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g); g.connect(c.destination);
      o.start(); o.stop(c.currentTime + dur);
    } catch (e) { /* sound is decoration; never break the game */ }
  }
  return {
    unlock: function () { ac(); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    chop: function () { tone(180, 0.09, 'square', 0.06, 90); },
    pickup: function () { tone(660, 0.1, 'sine', 0.07, 990); },
    hit: function () { tone(140, 0.16, 'sawtooth', 0.09, 70); },
    craft: function () { tone(520, 0.12, 'triangle', 0.07, 780); },
    howl: function () { tone(420, 0.9, 'sine', 0.05, 180); tone(630, 0.9, 'sine', 0.03, 260); },
    win: function () { tone(523, 0.22, 'triangle', 0.08); tone(659, 0.22, 'triangle', 0.08); tone(784, 0.4, 'triangle', 0.08); },
    lose: function () { tone(220, 0.5, 'sawtooth', 0.06, 55); }
  };
})();
