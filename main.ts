// main.ts — the entrypoint that hands EMBER CLASH in.
// One clear job: copy game/ and screenshots/ into the output directory
// and write the dossier the kit's library builds from them, byte for byte.
// Standard library only. It never deletes the output directory itself:
// it clears what is inside it, so a root-owned output folder inside a
// sticky parent still works, and every run writes the same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(import.meta.dirname);
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function clearInside(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function main(): void {
  clearInside(OUT);
  cpSync(join(REPO_ROOT, 'game'), join(OUT, 'game'), { recursive: true });
  cpSync(join(REPO_ROOT, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });
  const dossier = buildDossier(OUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(OUT, 'dossier.json'), dossier);
}

main();
