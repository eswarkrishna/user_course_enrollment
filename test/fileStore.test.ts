import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileConfigSource } from '../src/store/FileConfigSource.ts';
import { FileStateRepository } from '../src/store/FileStateRepository.ts';

const seedDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enroll-store-'));
  fs.copyFileSync(path.join(seedDir, 'offering.json'), path.join(dir, 'offering.json'));
  fs.copyFileSync(path.join(seedDir, 'learners.json'), path.join(dir, 'learners.json'));
  return dir;
}

const e = (id: string) => ({ learnerId: id, enrolledAt: '2026-01-01T00:00:00.000Z' });
const w = (id: string, seq: any) => ({ learnerId: id, joinedAt: '2026-01-01T00:00:00.000Z', seq });
const good = () => ({ enrolled: [e('a'), e('b')], waitlist: [w('c', 2), w('d', 5)], nextSeq: 6 });

test('1 loadState with no file returns empty state and creates no file', async () => {
  const dir = tempDir();
  const state = await new FileStateRepository(dir).loadState();
  assert.deepEqual(state, { enrolled: [], waitlist: [], nextSeq: 1 });
  assert.equal(fs.existsSync(path.join(dir, 'state.json')), false);
});

test('2 saveState then a new instance loadState returns the same data', async () => {
  const dir = tempDir();
  await new FileStateRepository(dir).saveState(good());
  assert.deepEqual(await new FileStateRepository(dir).loadState(), good());
});

test('3 saveState leaves no .tmp files', async () => {
  const dir = tempDir();
  const repo = new FileStateRepository(dir);
  await repo.saveState(good());
  await repo.saveState({ enrolled: [], waitlist: [], nextSeq: 1 });
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp')), []);
});

test('4 a valid state with seq gaps loads', async () => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(good()));
  assert.deepEqual(await new FileStateRepository(dir).loadState(), good());
});

const bad = (b: any) => ({ ...good(), ...b });
const corrupt: Array<[string, string]> = [
  ['not json', '{not json'],
  ['null', 'null'],
  ['array', '[]'],
  ['enrolled missing', JSON.stringify({ waitlist: [], nextSeq: 1 })],
  ['enrolled object', JSON.stringify(bad({ enrolled: {} }))],
  ['waitlist missing', JSON.stringify({ enrolled: [], nextSeq: 1 })],
  ['waitlist string', JSON.stringify(bad({ waitlist: 'x' }))],
  ['enrolled entry string', JSON.stringify(bad({ enrolled: ['a'] }))],
  ['enrolled learnerId missing', JSON.stringify(bad({ enrolled: [{ enrolledAt: 'x' }] }))],
  ['enrolled learnerId empty', JSON.stringify(bad({ enrolled: [e('')] }))],
  ['enrolled learnerId invalid', JSON.stringify(bad({ enrolled: [e('a b')] }))],
  ['enrolled enrolledAt missing', JSON.stringify(bad({ enrolled: [{ learnerId: 'a' }] }))],
  ['waitlist learnerId missing', JSON.stringify(bad({ waitlist: [{ joinedAt: 'x', seq: 1 }] }))],
  ['waitlist joinedAt missing', JSON.stringify(bad({ waitlist: [{ learnerId: 'c', seq: 1 }] }))],
  ['waitlist seq missing', JSON.stringify(bad({ waitlist: [{ learnerId: 'c', joinedAt: 'x' }] }))],
  ['waitlist seq 0', JSON.stringify(bad({ waitlist: [w('c', 0)] }))],
  ['waitlist seq -1', JSON.stringify(bad({ waitlist: [w('c', -1)] }))],
  ['waitlist seq 1.5', JSON.stringify(bad({ waitlist: [w('c', 1.5)] }))],
  ['waitlist seq string', JSON.stringify(bad({ waitlist: [w('c', '2')] }))],
  ['nextSeq missing', JSON.stringify({ enrolled: [], waitlist: [] })],
  ['nextSeq 0', JSON.stringify(bad({ nextSeq: 0 }))],
  ['nextSeq -1', JSON.stringify(bad({ nextSeq: -1 }))],
  ['nextSeq 1.5', JSON.stringify(bad({ nextSeq: 1.5 }))],
  ['nextSeq string', JSON.stringify(bad({ nextSeq: '3' }))],
  ['duplicate in enrolled', JSON.stringify(bad({ enrolled: [e('a'), e('a')] }))],
  ['duplicate in waitlist', JSON.stringify(bad({ waitlist: [w('c', 1), w('c', 2)] }))],
  ['duplicate across lists', JSON.stringify(bad({ waitlist: [w('a', 2)] }))],
  ['seq decreasing', JSON.stringify(bad({ waitlist: [w('c', 3), w('d', 2)], nextSeq: 6 }))],
  ['seq equal', JSON.stringify(bad({ waitlist: [w('c', 2), w('d', 2)], nextSeq: 6 }))],
  ['seq equals nextSeq', JSON.stringify(bad({ waitlist: [w('c', 6)], nextSeq: 6 }))],
  ['seq above nextSeq', JSON.stringify(bad({ waitlist: [w('c', 9)], nextSeq: 6 }))],
  ['enrolled above capacity', JSON.stringify(bad({ enrolled: [e('a'), e('b'), e('x')] }))],
];

for (const [name, content] of corrupt) {
  test(`5 corrupt state is rejected and left unchanged: ${name}`, async () => {
    const dir = tempDir();
    const file = path.join(dir, 'state.json');
    fs.writeFileSync(file, content);
    await assert.rejects(new FileStateRepository(dir).loadState(), (err: any) => {
      assert.equal(err.code, 'STATE_CORRUPT');
      assert.equal(err.path, file);
      assert.ok(typeof err.reason === 'string' && err.reason.length > 0);
      return true;
    });
    assert.equal(fs.readFileSync(file, 'utf8'), content);
  });
}

test('5b missing offering.json is a plain error, not STATE_CORRUPT', async () => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(good()));
  fs.rmSync(path.join(dir, 'offering.json'));
  await assert.rejects(new FileStateRepository(dir).loadState(), (err: any) => err.code !== 'STATE_CORRUPT');
});

test('6 loadLearners and loadOffering reflect edits between calls', async () => {
  const dir = tempDir();
  const config = new FileConfigSource(dir);
  assert.equal((await config.loadOffering()).capacity, 2);
  fs.writeFileSync(path.join(dir, 'offering.json'), JSON.stringify({ courseId: 'CS201', capacity: 3, prerequisites: [] }));
  assert.equal((await config.loadOffering()).capacity, 3);
  const before = await config.loadLearners();
  fs.writeFileSync(path.join(dir, 'learners.json'), JSON.stringify([{ learnerId: 'zed', completedCourses: [] }]));
  const after = await config.loadLearners();
  assert.notDeepEqual(before, after);
  assert.deepEqual(after, [{ learnerId: 'zed', completedCourses: [] }]);
});

test('6b invalid seed files throw a plain error', async () => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, 'offering.json'), '{nope');
  await assert.rejects(new FileConfigSource(dir).loadOffering());
  fs.writeFileSync(path.join(dir, 'learners.json'), '{"a":1}');
  await assert.rejects(new FileConfigSource(dir).loadLearners());
});
