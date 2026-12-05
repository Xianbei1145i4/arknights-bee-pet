import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const watch = process.argv.includes('--watch');

fs.mkdirSync(path.join(root, 'dist', 'main'), { recursive: true });
fs.mkdirSync(path.join(root, 'dist', 'renderer'), { recursive: true });

/** @type {import('esbuild').BuildOptions[]} */
const targets = [
  {
    entryPoints: [path.join(root, 'src', 'main', 'main.ts')],
    outfile: path.join(root, 'dist', 'main', 'main.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
    sourcemap: true,
    logLevel: 'info',
  },
  {
    entryPoints: [path.join(root, 'src', 'main', 'preload.ts')],
    outfile: path.join(root, 'dist', 'main', 'preload.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
    sourcemap: true,
    logLevel: 'info',
  },
  {
    entryPoints: [path.join(root, 'src', 'desktop', 'index.ts')],
    outfile: path.join(root, 'dist', 'renderer', 'desktop.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'chrome130',
    sourcemap: true,
    loader: { '.svg': 'dataurl', '.png': 'dataurl' },
    logLevel: 'info',
  },
  {
    entryPoints: [path.join(root, 'src', 'ui', 'index.tsx')],
    outfile: path.join(root, 'dist', 'renderer', 'ui.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'chrome130',
    jsx: 'automatic',
    sourcemap: true,
    loader: { '.svg': 'dataurl', '.png': 'dataurl' },
    logLevel: 'info',
  },
];

async function run() {
  const start = Date.now();
  if (watch) {
    const contexts = await Promise.all(targets.map((t) => esbuild.context(t)));
    await Promise.all(contexts.map((c) => c.watch()));
    console.log(`[build] watching ${targets.length} bundles...`);
  } else {
    await Promise.all(targets.map((t) => esbuild.build(t)));
    // Ensure CSS outputs exist even if an entry has not imported CSS yet
    for (const cssName of ['desktop.css', 'ui.css']) {
      const cssPath = path.join(root, 'dist', 'renderer', cssName);
      if (!fs.existsSync(cssPath)) {
        fs.writeFileSync(cssPath, '/* generated placeholder */\n', 'utf8');
      }
    }
    console.log(`[build] built ${targets.length} bundles in ${Date.now() - start}ms`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
