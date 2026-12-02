// Starshard Rush — hand-in program (Node 22, standard library only).
//
// The game is the static site in game/ (open game/index.html in a desktop
// browser; it loads nothing from the network). This program hands the entry
// in: it copies game/ and screenshots/ into the output directory and writes
// dossier.json there with buildDossier from the kit's vendor library, under
// the same caps the scorer enforces.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output directory is emptied, never removed: the grader mounts it
// owned by another user, and removing the directory itself fails with
// EPERM. Files copied in from a read-only repository arrive read-only, so
// anything already in the output is made writable before it is deleted.

import {
  chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// What gets handed in, in order: the game, then its screenshots.
const PARTS = ['game', 'screenshots'];

// The scorer's caps, as the kit prescribes: only text_max_bytes shapes the
// dossier's bytes; the rest refuse anything the scorer would refuse.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Makes a copied file or tree writable so a later run can delete it.
function makeWritable(path) {
  const st = statSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  } else {
    chmodSync(path, 0o644);
  }
}

// Deletes everything inside dir but never dir itself.
function clearContents(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    makeWritable(path);
    rmSync(path, { recursive: true, force: true });
  }
}

function copyInto(name) {
  const from = join(here, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outDir, name), { recursive: true });
}

// Counts the files and bytes under dir, so the log says what was handed in.
function tally(dir) {
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      const sub = tally(path);
      files += sub.files;
      bytes += sub.bytes;
    } else {
      files += 1;
      bytes += st.size;
    }
  }
  return { files, bytes };
}

function handIn() {
  mkdirSync(outDir, { recursive: true });
  clearContents(outDir);
  for (const part of PARTS) copyInto(part);
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const { files, bytes } = tally(outDir);
  console.log(`starshard-rush: handed in ${files} files (${bytes} bytes); dossier.json ${Buffer.byteLength(dossier)} bytes`);
}

handIn();
