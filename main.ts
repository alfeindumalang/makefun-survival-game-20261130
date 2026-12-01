// Bertahan di Pulau Harapan — the entry program for make.fun's survival game
// bounty. It hands the game in: it copies this folder's game/ (the playable
// island survival game, plain static files a desktop browser loads offline)
// and screenshots/ (real renders of the game) into the output folder the
// grader provides, then writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library.
//
// The program uses only the Node standard library and makes no network
// request. It never deletes anything: in the grader the output folder is a
// mount point, so it only creates folders and overwrites files inside it.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

console.log('Bertahan di Pulau Harapan: handing the game in…');

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse anyway (more than 4 screenshots
// or one over 256 KiB; more than 993 files under game/ or 48 MiB of game
// files in all; a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Bertahan di Pulau Harapan: dossier written.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every one instead, so one
  // local run shows all of them. The grader keeps a run's output from you,
  // so this local run is where you read them before you submit.
  console.error(listRefusals(out, caps, err));
  process.exitCode = 1;
}

// ---- What the dossier refuses, in full ----

/** One readable line per problem, or an empty list when the tree is fine. */
function listRefusals(dir: string, caps: DossierCaps, err: Error): string {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  // game/: every file and folder counts toward the entry cap, every file's
  // bytes toward the byte cap, and every path toward the path cap.
  const gameDir = join(dir, 'game');
  let game: ReturnType<typeof readdirSync> = [];
  try {
    game = readdirSync(gameDir, { withFileTypes: true });
  } catch {
    problems.push('dossier: game/ is missing or unreadable (it holds the playable game, index.html at its root)');
  }
  if (game.length > 0) {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const walk = (rel: string) => {
      for (const e of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          problems.push(`dossier cap: game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) walk(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          problems.push(`dossier: game/${path} is a link or special file (game/ holds plain files and folders only)`);
        }
      }
    };
    try {
      walk('');
    } catch {
      problems.push('dossier: game/ could not be walked to the end');
    }
    if (entries > caps.game_max_files!) problems.push(`dossier cap: game/ has ${fmt(entries)} files and folders (max ${fmt(caps.game_max_files!)})`);
    if (bytes > caps.game_max_bytes!) problems.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
    if (indexBytes === -1) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: plain PNG or JPEG files, the first by name the cover.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('dossier: screenshots/ is missing or unreadable (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0 && problems.filter((p) => p.includes('screenshots/')).length === 0) {
    problems.push('dossier: screenshots/ holds no image');
  }
  if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
  }

  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
