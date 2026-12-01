// Builds each game template's standalone runtime (src/game/runtime/<template>.ts) into
// public/game-runtime/<template>.js, which every export copies as game.js.
// Runs before `npm run dev` and `npm run build`. The output folder is GAME_RUNTIME_DIR in
// config/export_config.ts (a unit test checks they match); it is gitignored.
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_DIR = 'public/game-runtime';
const entries = readdirSync(path.join(root, 'src/game/runtime')).filter(
  (f) => f.endsWith('.ts') && f !== 'boot.ts',
);

const started = Date.now();
await build({
  absWorkingDir: root,
  entryPoints: entries.map((f) => `src/game/runtime/${f}`),
  outdir: OUT_DIR,
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  platform: 'browser',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'warning',
});
console.log(`Game runtime built (${entries.join(', ')}) in ${Date.now() - started} ms`);
