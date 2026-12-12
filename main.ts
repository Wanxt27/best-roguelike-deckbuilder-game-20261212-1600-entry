// KARTU REMBULAN — The Moonlit Deck: hand-in program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier.
// v2: fail fast on a malformed entry (missing index, wrong screenshot
// count/size) before touching the output, and print a verifiable
// inventory + dossier hash so two runs can be compared byte for byte.
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_SHOT_BYTES = 256 * 1024;

// --- validate the entry before writing anything ---
if (!existsSync(join(root, 'game', 'index.html'))) {
  throw new Error('game/index.html is missing — nothing to hand in');
}
const shots = readdirSync(join(root, 'screenshots'))
  .filter((name) => /\.(jpe?g|png)$/i.test(name))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
}
for (const name of shots) {
  const bytes = statSync(join(root, 'screenshots', name)).size;
  if (bytes > MAX_SHOT_BYTES) {
    throw new Error(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
  }
}

// --- copy into the output directory ---
mkdirSync(out, { recursive: true });
// Never delete the output directory itself (it may be a mount point);
// clear only the entries this program owns.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const target = join(out, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// --- build and write the dossier ---
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: MAX_SHOT_BYTES },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

const sha = createHash('sha256').update(dossier).digest('hex');
console.log(`screenshots: ${shots.join(', ')}`);
console.log(`dossier.json: ${dossier.length} bytes, sha256 ${sha}`);
console.log(`handed in to ${out}`);
