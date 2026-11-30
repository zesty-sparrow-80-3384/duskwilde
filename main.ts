// Duskwilde — hand-in program. Copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier.
//
// Runs on Node 22 with the standard library only. Deterministic: the same
// repository always writes the same bytes (sorted copy order, no timestamps).
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

function listFilesSorted(dir) {
  const found = [];
  (function walk(d) {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else found.push(p);
    }
  })(dir);
  return found;
}

function main() {
  const gameDir = join(REPO, 'game');
  const shotsDir = join(REPO, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing — nothing to hand in');
  }
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort() : [];
  if (shots.length < 3 || shots.length > 4) {
    throw new Error('screenshots/ must hold 3 or 4 images, found ' + shots.length);
  }
  for (const shot of shots) {
    const size = statSync(join(shotsDir, shot)).size;
    if (size > 262144) throw new Error('screenshot ' + shot + ' is ' + size + ' bytes, over the 256 KiB cap');
  }
  mkdirSync(join(OUT, 'game'), { recursive: true });
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  cpSync(gameDir, join(OUT, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUT, 'screenshots'), { recursive: true });
  // Hand-in validation: the copy must be a plain-file tree (no symlinks —
  // the gate refuses them) and must match the repository file for file.
  for (const f of listFilesSorted(join(OUT, 'game'))) {
    if (lstatSync(f).isSymbolicLink()) throw new Error('symlink in game tree: ' + f);
  }
  const repoFiles = listFilesSorted(gameDir).map((f) => f.slice(gameDir.length));
  const outFiles = listFilesSorted(join(OUT, 'game')).map((f) => f.slice(join(OUT, 'game').length));
  if (JSON.stringify(repoFiles) !== JSON.stringify(outFiles)) {
    throw new Error('copied game tree does not match the repository');
  }
  const dossier = buildDossier(OUT, CAPS);
  if (dossier.length > 1572864) throw new Error('dossier is ' + dossier.length + ' bytes, over the 1.5 MiB cap');
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  const copied = listFilesSorted(join(OUT, 'game')).length + shots.length;
  console.log('Duskwilde handed in: ' + copied + ' files, dossier ' + dossier.length + ' bytes');
}

main();
