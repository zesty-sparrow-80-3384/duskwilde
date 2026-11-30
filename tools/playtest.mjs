// Duskwilde — real-Chrome playtest. Launches the dev server and headless
// Chromium, plays the game with real key events, checks the win path, and
// takes the 4 screenshots. Node 22+ stdlib only (CDP over the built-in
// WebSocket); no npm packages.
//
// Usage: node tools/playtest.mjs [--shots-only]
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = join(ROOT, '..');
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const PORT = 8123;
const shotsOnly = process.argv.includes('--shots-only');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
}

let server, chrome;
async function main() {
  server = spawn(process.execPath, [join(REPO, 'serve.ts')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9222', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
  // Wait for the DevTools endpoint.
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://localhost:9222/json/list');
      targets = await res.json();
      if (targets.find((t) => t.type === 'page')) break;
    } catch (e) { /* not up yet */ }
    await sleep(250);
  }
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no Chrome page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let idSeq = 0;
  const pending = new Map();
  const consoleErrors = [];
  const externalRequests = [];
  const failedRequests = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (!url.startsWith('http://localhost:' + PORT) && !url.startsWith('data:') && !url.startsWith('blob:')) externalRequests.push(url);
    }
    if (msg.method === 'Network.loadingFailed') failedRequests.push(msg.params.errorText);
    if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      failedRequests.push(msg.params.response.status + ' ' + msg.params.response.url);
    }
  };
  function send(method, params) {
    return new Promise((res, rej) => {
      const id = ++idSeq;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej(new Error('CDP timeout ' + method)); } }, 15000);
    });
  }
  async function evaljs(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async function key(type, keyName, code, vk) {
    await send('Input.dispatchKeyEvent', { type, key: keyName, code, windowsVirtualKeyCode: vk });
  }
  async function tap(keyName, code, vk) {
    await key('keyDown', keyName, code, vk);
    await sleep(60);
    await key('keyUp', keyName, code, vk);
  }
  async function hold(keyName, code, vk, ms) {
    await key('keyDown', keyName, code, vk);
    await sleep(ms);
    await key('keyUp', keyName, code, vk);
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  // Pin the viewport to exactly the canvas size: headless Chrome's default
  // viewport height varies between launches (608 vs 660 seen), which
  // letterboxes the canvas and makes screenshots differ run to run.
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.bringToFront');

  // ---- Interactive playtest (real keys, real loop) ----
  if (!shotsOnly) {
    await send('Page.navigate', { url: 'http://localhost:' + PORT + '/' });
    await sleep(1200);
    check('title screen shows', (await evaljs(`DW._state.screen`)) === 'title');
    await tap('Enter', 'Enter', 13);
    await sleep(300);
    check('Enter starts the game', (await evaljs(`DW._state.screen`)) === 'play');
    const x0 = await evaljs(`DW._state.player.x`);
    await hold('ArrowRight', 'ArrowRight', 39, 700);
    const x1 = await evaljs(`DW._state.player.x`);
    check('arrow keys move the warden', x1 - x0 > 60, 'moved ' + Math.round(x1 - x0) + 'px');
    // Gather: stand next to a tree and hold E.
    await evaljs(`(() => { const st = DW._state; const t = st.world.trees.find((tr) => tr.chops > 0); st.player.x = t.x + 30; st.player.y = t.y; })()`);
    const wood0 = await evaljs(`DW._state.player.inv.wood`);
    await hold('e', 'KeyE', 69, 2600);
    const wood1 = await evaljs(`DW._state.player.inv.wood`);
    check('holding E chops wood', wood1 > wood0, wood0 + ' -> ' + wood1);
    // Craft a campfire with real keys.
    await evaljs(`DW._state.player.inv.wood = 8; DW._state.player.inv.stone = 4;`);
    await tap('q', 'KeyQ', 81);
    await sleep(200);
    check('Q builds a campfire', (await evaljs(`DW._state.world.fires.length`)) === 1);
    // Craft + light a torch with real keys.
    await evaljs(`DW._state.player.inv.wood = 2; DW._state.player.inv.sap = 1;`);
    await tap('t', 'KeyT', 84);
    await sleep(150);
    await tap('t', 'KeyT', 84);
    await sleep(150);
    check('T crafts and lights a torch', (await evaljs(`DW._state.player.torchLit`)) === true);
    // Cook a meal at the fire.
    await evaljs(`(() => { const st = DW._state; st.player.inv.berries = 3; st.player.hunger = 40; const f = st.world.fires[0]; st.player.x = f.x; st.player.y = f.y; })()`);
    await tap('c', 'KeyC', 67);
    await sleep(150);
    check('C cooks a meal at the fire', (await evaljs(`DW._state.player.hunger`)) > 40);
    // Night falls: wolves spawn and hunt, but the firelight holds them.
    await evaljs(`(() => { const st = DW._state; const C = DW.CFG; st.phaseT = C.dayLen + C.duskLen - 0.2; })()`);
    await sleep(1200);
    check('night brings wolves', (await evaljs(`DW._state.phase`)) === 'night' && (await evaljs(`DW._state.wolves.length`)) >= 3, (await evaljs(`DW._state.wolves.length`)) + ' wolves');
    const hp0 = await evaljs(`DW._state.player.hp`);
    await sleep(3000);
    const hp1 = await evaljs(`DW._state.player.hp`);
    check('firelight keeps the warden safe', hp1 >= hp0 - 0.5, 'hp ' + Math.round(hp0) + ' -> ' + Math.round(hp1));
    // Hatchet swing repels a wolf.
    await evaljs(`(() => { const st = DW._state; const w = st.wolves[0]; const p = st.player; w.x = p.x + 50; w.y = p.y; w.hp = 50; })()`);
    await tap(' ', 'Space', 32);
    await sleep(400);
    check('hatchet swing hits a wolf', (await evaljs(`DW._state.wolves[0] ? DW._state.wolves[0].hp : 0`)) < 50);
    // Spike wall breaks one charge.
    // Spike wall breaks one charge (away from any firelight, torch out).
    await evaljs(`(() => { const st = DW._state; const p = st.player; p.torchLit = false; p.x = 1400; p.y = 1000; st.world.spikes.push({ x: p.x + 40, y: p.y, hp: 1 }); const w = st.wolves[0]; w.x = p.x + 46; w.y = p.y; w.stun = 0; DW.updateWolves(st, 0.05); })()`);
    await sleep(200);
    check('spike wall breaks a wolf charge', (await evaljs(`DW._state.world.spikes.length`)) === 0);
    // Survive night 3 into dawn, then light the pyre and win.
    await evaljs(`(() => { const st = DW._state; const C = DW.CFG; st.night = 3; st.phase = 'night'; st.phaseT = C.dayLen + C.duskLen + C.nightLen - 0.2; })()`);
    await sleep(900);
    check('dawn after night 3', (await evaljs(`DW._state.night`)) === 4 && (await evaljs(`DW._state.phase`)) === 'day');
    await evaljs(`(() => { const st = DW._state; st.player.inv.wood = 10; st.player.inv.stone = 6; st.player.x = st.world.pyre.x; st.player.y = st.world.pyre.y; })()`);
    await tap('b', 'KeyB', 66);
    await sleep(300);
    check('lighting the pyre wins the game', (await evaljs(`DW._state.screen`)) === 'win');
    check('no console errors during play', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
    check('no external requests', externalRequests.length === 0, externalRequests.join(', ').slice(0, 200));
    check('no failed requests', failedRequests.length === 0, failedRequests.join(', ').slice(0, 200));
  }

  // ---- Screenshots (frozen deterministic scenes) ----
  const shots = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));
  for (const s of shots) {
    await send('Page.navigate', { url: 'http://localhost:' + PORT + '/?shot=' + s.shot });
    await sleep(900);
    const shot1 = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 } });
    const buf1 = Buffer.from(shot1.data, 'base64');
    const shot2 = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 } });
    const buf2 = Buffer.from(shot2.data, 'base64');
    const h1 = createHash('sha256').update(buf1).digest('hex');
    const h2 = createHash('sha256').update(buf2).digest('hex');
    let buf = buf1, quality = 80;
    while (buf.length > 262144 && quality > 40) {
      quality -= 10;
      const retry = await send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 } });
      buf = Buffer.from(retry.data, 'base64');
    }
    writeFileSync(join(REPO, 'screenshots', s.file), buf);
    check('screenshot ' + s.file + ' <= 256 KiB', buf.length <= 262144, buf.length + ' bytes @q' + quality);
    check('screenshot ' + s.file + ' deterministic', h1 === h2, h1.slice(0, 12));
  }
  check('no console errors on shots', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));

  ws.close();
  chrome.kill();
  server.kill();
  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error('PLAYTEST ERROR: ' + e.message);
  try { chrome && chrome.kill(); } catch (e2) {}
  try { server && server.kill(); } catch (e2) {}
  process.exit(1);
});
