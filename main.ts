// Floodlight Cup — the entrypoint make.fun runs (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ beside this file into
// /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library, so the judge can read the game.
// Run it locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty (game/ files, screenshots, dossier text).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkTree(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (3 or 4 PNG or JPEG renders of the game)');
    return problems;
  }
  const shots = readdirSync(shotsDir)
    .filter((n) => !n.startsWith('.') && lstatSync(join(shotsDir, n)).isFile())
    .sort();
  if (shots.length < 3 || shots.length > Math.min(caps.screenshots?.max ?? 4, DOSSIER_MAX_IMAGES)) {
    problems.push(`screenshots/ holds ${shots.length} images, need 3 or 4`);
  }
  const maxShot = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: bad name (letters, digits and . _ - only)`);
    }
    if (lstatSync(join(shotsDir, name)).size > maxShot) {
      problems.push(`screenshots/${name} is over ${maxShot} bytes`);
    }
  }
  return problems;
}

const problems = checkTree();
if (problems.length > 0) {
  fail(`entry is not ready:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  fail(`no dossier.json written: ${err.message} (index.html max ${INDEX_HTML_MAX_BYTES} bytes)`);
}

console.log(`Floodlight Cup handed in to ${out}`);
