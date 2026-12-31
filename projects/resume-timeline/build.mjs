// Rebuild the two checked-in assets only when the poster, data or Viewer changes.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const docs = resolve(here, '../../docs');
const lib = resolve(here, '../../../resume-viewer/lib');
const script = resolve(docs, 'assets/home/resume-timeline.js');
const fallback = resolve(docs, '_includes/feature/chart.html');
const read = (file) => readFileSync(file, 'utf8');
const check = process.argv.includes('--check');
const previous = existsSync(fallback) && read(fallback).match(/as of ([\d-]+)/)?.[1];
const asOf =
  process.argv.find((arg) => /^\d{4}-\d{2}-\d{2}$/.test(arg)) ||
  previous ||
  new Date().toISOString().slice(0, 10);
const esbuild = createRequire(resolve(lib, 'package.json'))('esbuild');
const { outputFiles } = await esbuild.build({
  entryPoints: [resolve(here, 'preview.js')],
  alias: { '@viewer': resolve(lib, 'src/viewer') },
  target: 'es2021',
  format: 'esm',
  bundle: true,
  write: false,
  minify: true,
  banner: {
    js: '// Generated from projects/resume-timeline/preview.js and Resume Viewer. See projects/resume-timeline/README.md.',
  },
});
const js = outputFiles[0].text;
const { render, calendar } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);
const data = JSON.parse(read(resolve(docs, '_data/resume.json')));
const snapshot = calendar(asOf)?.at;
assert.ok(snapshot, 'Supply a valid snapshot date');
const fallbackHtml = [
  `<!-- Fallback as of ${asOf}. Regenerate with projects/resume-timeline/build.mjs. -->`,
  render(data, 1180, 370, snapshot, 'wide'),
  render(data, 360, 235, snapshot, 'compact'),
  '',
].join('\n');

for (const [path, body] of [
  [script, js],
  [fallback, fallbackHtml],
]) {
  if (check) {
    if (read(path) !== body) throw new Error(`Out of date: ${path}`);
  } else writeFileSync(path, body);
}
console.log(`${check ? 'Verified' : 'Updated'} website poster and fallback for ${asOf}.`);
