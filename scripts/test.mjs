import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const engineDir = path.join(root, 'src', 'engine');
const outDir = path.join(root, 'dist', 'test');

function findTests(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findTests(full));
    } else if (entry.isFile() && /\.test\.tsx?$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const testFiles = findTests(engineDir);
if (testFiles.length === 0) {
  console.error('[test] No *.test.ts files found under src/engine');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const builtFiles = [];
for (const file of testFiles) {
  const rel = path.relative(engineDir, file).replace(/\.tsx?$/, '.mjs');
  const outfile = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  await esbuild.build({
    entryPoints: [file],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    sourcemap: 'inline',
  });
  builtFiles.push(outfile);
}

const res = spawnSync(process.execPath, ['--test', ...builtFiles], {
  stdio: 'inherit',
  cwd: root,
});

process.exit(res.status ?? 1);
