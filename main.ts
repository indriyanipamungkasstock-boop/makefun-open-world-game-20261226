// Ember Isles — Lantern Courier, a best-open-world-game entry (Node 22,
// standard library only). The game is this directory's game/ folder, plain
// static files a desktop browser loads offline (game/index.html and its ES
// modules, no library and no network request), and this program hands it in:
// it copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files, in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: no dossier.json written: ${message}`);
  process.exit(1);
}

// Start from a clean slate, without ever touching the output folder itself:
// the grader mounts /output, so deleting that directory errors out (EBUSY)
// and fails the run. Instead, make sure the folder exists, then walk its
// entries and remove each one in turn — files, folders, and links alike.
// Running twice in a row must leave identical bytes behind, so no stale
// file from an earlier run may survive.
function clearOutputContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const contents = readdirSync(dir);
  for (let i = 0; i < contents.length; i++) {
    rmSync(join(dir, contents[i]), { recursive: true, force: true });
  }
}
clearOutputContents(out);
if (!existsSync(join(here, 'game', 'index.html'))) {
  fail('game/index.html is missing (the page a browser opens, at game/\'s root)');
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) fail(err.message);
  throw err;
}

console.log('main.ts: wrote /output (game/, screenshots/, dossier.json)');
