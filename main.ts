// main.ts — Ember Clash hand-in program
// Copies game/ and screenshots/ to the output directory, writes dossier.json
// Resolves all paths from this file's own location, never from cwd.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, mkdirSync, writeFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Self-relative root — never rely on process.cwd()
const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const repoRoot   = __dirname;

// Determine output directory: grader sets the platform variable; outside the
// grader we fall back to the MAKEFUN_OUTPUT_DIR env var.
const outputDir =
  process.env['MAKEFUN_OUTPUT_DIR'] ||
  '/output';

// (1) Before copying, verify game/ and screenshots/ exist under the repo root
// and fail with a clear error message naming the missing directory if either is absent.
const srcGame = join(repoRoot, 'game');
const srcShots = join(repoRoot, 'screenshots');

if (!existsSync(srcGame)) {
  console.error(`Error: missing required directory: ${srcGame}`);
  process.exit(1);
}
if (!existsSync(srcShots)) {
  console.error(`Error: missing required directory: ${srcShots}`);
  process.exit(1);
}

// Ensure the output directory exists
mkdirSync(outputDir, { recursive: true });

// (2) Wipe the destination output/game and output/screenshots directories first
// (recursive remove, ignore if absent) so stale files from an earlier run can never linger in the output.
const dstGame = join(outputDir, 'game');
const dstShots = join(outputDir, 'screenshots');
rmSync(dstGame, { recursive: true, force: true });
rmSync(dstShots, { recursive: true, force: true });

// Copy game/ → output/game/
cpSync(srcGame, dstGame, { recursive: true });

// Copy screenshots/ → output/screenshots/
cpSync(srcShots, dstShots, { recursive: true });

// Build and write dossier.json
const dossierBytes = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

const dossierPath = join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossierBytes);

// (3) After writing dossier.json, verify the file exists and log its byte size.
if (!existsSync(dossierPath)) {
  console.error(`Error: dossier.json was not written successfully at ${dossierPath}`);
  process.exit(1);
}
const stats = statSync(dossierPath);
console.log('Ember Clash: output written to', outputDir);
console.log('dossier.json size:', stats.size, 'bytes');
