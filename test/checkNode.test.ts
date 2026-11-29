import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The guard is plain JavaScript so it can run on a Node too old to load .ts files.
const guard = new URL('../scripts/check-node.mjs', import.meta.url);
const run = (version: string) =>
  spawnSync(process.execPath, [fileURLToPath(guard), version], { encoding: 'utf8' });

test('old Node versions fail with the documented message and an upgrade hint', () => {
  for (const v of ['22.12.0', '20.19.0', '18.0.0', '22.17.9']) {
    const r = run(v);
    assert.equal(r.status, 1, v);
    assert.match(r.stderr, new RegExp(`Node 22\\.18 or newer is required; found ${v.replaceAll('.', '\\.')}`));
    assert.match(r.stderr, /nodejs\.org/);
  }
});

test('Node 22.18 and newer pass silently', () => {
  for (const v of ['22.18.0', '22.23.5', '23.0.0', '24.1.0']) {
    const r = run(v);
    assert.equal(r.status, 0, v);
    assert.equal(r.stderr, '');
  }
});

test('every npm script that loads TypeScript runs the guard first', () => {
  const scripts = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts;
  for (const name of ['test', 'start', 'demo', 'smoke', 'reset']) {
    assert.match(scripts[name], /^node scripts\/check-node\.mjs && /, name);
  }
});
