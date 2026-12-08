// MIDNIGHT DERBY hand-in program (Node 22, standard library only).
//
// The playable game lives in game/ beside this file: plain static files a desktop
// browser opens offline, starting at game/index.html. This program stages the entry
// for the grader: it copies game/ and screenshots/ into the output directory and
// writes dossier.json there, the summary the judge reads, using the vendored
// make.fun library in vendor/makefun-game.ts.
//
// Run it the way the grader does:
//   node main.ts                     (writes to /output)
//   MAKEFUN_OUTPUT_DIR=out node main.ts   (writes to ./out instead, for local checks)
//
// The scorer rebuilds the dossier from the handed-in game/ and screenshots/ with
// the same library and requires byte equality, so the caps below mirror the
// bounty's gate exactly: only text_max_bytes shapes the dossier bytes, the rest
// refuse an entry the scorer would refuse anyway.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const handInDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's limits for this bounty: at most 4 screenshots of 256 KiB each; game/
// holds at most 993 entries and 48 MiB of files (the grader caps the whole output
// at 1000 entries, which game/ shares with screenshots/ and dossier.json), and no
// path under game/ runs past 1000 UTF-8 bytes.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

stageEntryFiles();
writeDossierOrExplain();

/** Copies game/ and screenshots/ from beside this file into the hand-in directory. */
function stageEntryFiles(): void {
  mkdirSync(handInDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(handInDir, 'game'), { recursive: true });
  mkdirSync(join(handInDir, 'screenshots'), { recursive: true });
  const shotsSource = join(repoRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(handInDir, 'screenshots'), { recursive: true });
  }
}

/**
 * Writes dossier.json into the hand-in directory. When buildDossier refuses the
 * entry it stops at the first reason it meets; the grader never shows a run's
 * output back, so a local run is where the full list of reasons gets printed.
 */
function writeDossierOrExplain(): void {
  try {
    writeFileSync(join(handInDir, 'dossier.json'), buildDossier(handInDir, gateCaps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(explainRefusal(err));
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// Refusal reporting: walks the staged entry the way buildDossier does and lists
// every reason it would refuse, one per line, instead of only the first.
// ---------------------------------------------------------------------------

/** A count or byte size with thousands separators, for refusal messages. */
const grouped = (value: number): string => value.toLocaleString('en-US');

/** A screenshot file name the dossier accepts: letters, digits and . _ -, 1–128 chars, never starting with . or -. */
const SCREENSHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** The eight bytes every PNG file opens with. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function isPlainDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Every refusal buildDossier would make of the staged entry under gateCaps. */
function collectRefusals(): string[] {
  const reasons: string[] = [];
  checkGameTree(reasons);
  checkScreenshots(reasons);
  return reasons;
}

function checkGameTree(reasons: string[]): void {
  const gameDir = join(handInDir, 'game');
  const maxEntries = gateCaps.game_max_files ?? Infinity;
  const maxTreeBytes = gateCaps.game_max_bytes ?? Infinity;
  const maxPathBytes = gateCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isPlainDirectory(gameDir)) {
    reasons.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }

  const files: { path: string; bytes: number }[] = [];
  const directories: string[] = [];
  const longPaths: string[] = [];
  const entriesPerTopDir = new Map<string, number>();
  let entryCount = 0;

  const walk = (rel: string): void => {
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      reasons.push(`dossier: ${rel === '' ? 'game/' : `game/${rel}/`} cannot be read`);
      return;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        longPaths.push(`dossier cap: game/${path} is a path of ${grouped(pathBytes)} bytes (max ${grouped(maxPathBytes)})`);
      }
      entryCount++;
      const stat = lstatSync(join(gameDir, path));
      if (stat.isDirectory()) {
        directories.push(path);
        walk(path);
      } else if (stat.isFile()) {
        files.push({ path, bytes: stat.size });
      } else {
        reasons.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = path.split('/')[0]!;
        entriesPerTopDir.set(top, (entriesPerTopDir.get(top) ?? 0) + 1);
      }
    }
  };
  walk('');

  reasons.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    reasons.push(`dossier cap: ... and ${grouped(longPaths.length - 5)} more paths under game/ over ${grouped(maxPathBytes)} bytes`);
  }
  if (entryCount > maxEntries) {
    const busiest = [...entriesPerTopDir]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${grouped(count)})`);
    reasons.push(`dossier cap: game/ has ${grouped(entryCount)} files and directories (max ${grouped(maxEntries)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > maxTreeBytes) {
    const largest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.path} (${grouped(f.bytes)} bytes)`);
    reasons.push(`dossier cap: game/'s files come to ${grouped(totalBytes)} bytes (max ${grouped(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
  }

  const indexPage = files.find((f) => f.path === 'index.html');
  if (directories.includes('index.html')) {
    reasons.push('dossier: game/index.html is a directory, not the page');
  } else if (indexPage === undefined) {
    reasons.push("dossier: game/index.html is missing (the page a browser opens, at game's root)");
  } else if (indexPage.bytes > INDEX_HTML_MAX_BYTES) {
    reasons.push(`dossier cap: game/index.html is ${grouped(indexPage.bytes)} bytes (max ${grouped(INDEX_HTML_MAX_BYTES)})`);
  }
}

function checkScreenshots(reasons: string[]): void {
  const shotsDir = join(handInDir, 'screenshots');
  const maxShots = Math.min(gateCaps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(gateCaps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isPlainDirectory(shotsDir)) {
    reasons.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  let listing;
  try {
    listing = readdirSync(shotsDir, { withFileTypes: true });
  } catch {
    reasons.push('dossier: screenshots/ cannot be read');
    return;
  }
  const shots = listing
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  if (shots.length === 0) reasons.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    reasons.push(`dossier cap: screenshots/ has ${grouped(shots.length)} files (max ${grouped(maxShots)}): ${shots.join(', ')}`);
  }

  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!SCREENSHOT_NAME.test(name)) {
      reasons.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      reasons.push(`dossier cap: screenshots/${name} is ${grouped(bytes)} bytes (max ${grouped(maxShotBytes)})`);
    }
    if (!looksLikePngOrJpeg(path)) {
      reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

/** Whether a file opens with the PNG signature or the JPEG start-of-image marker. */
function looksLikePngOrJpeg(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  const isPng = head.equals(PNG_SIGNATURE);
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return isPng || isJpeg;
}

/** The stderr text for a refused entry: every reason found, then buildDossier's own first refusal. */
function explainRefusal(err: Error): string {
  let reasons: string[] = [];
  try {
    reasons = collectRefusals();
  } catch {
    // A file vanished mid-walk; buildDossier's own words below still name its refusal.
  }
  if (reasons.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const count = reasons.length === 1 ? '1 reason' : `${reasons.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${count}):`,
    ...reasons.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
