import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeConcurrencyData, runParallel, runSequential } from './helpers/runParallel.ts';

const id = (n: number) => `u${String(n).padStart(2, '0')}`;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => id(from + i));

function readState(dir: string): { enrolled: any[]; waitlist: any[]; nextSeq: number } {
  return JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
}

// Invariants that must hold in every final state (test 5 is included).
function assertConsistent(dir: string): ReturnType<typeof readState> {
  const state = readState(dir);
  const ids = [...state.enrolled, ...state.waitlist].map((e) => e.learnerId);
  assert.equal(new Set(ids).size, ids.length, 'a learner appears twice');
  assert.ok(state.enrolled.length <= 2, 'capacity exceeded');
  const seqs = state.waitlist.map((w) => w.seq);
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b), 'waitlist seq not increasing');
  assert.equal(new Set(seqs).size, seqs.length);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.includes('.lock') || f.endsWith('.tmp')), [], 'leftover files');
  return state;
}

// Sets up the state of test 1: 10 parallel enrolls, then returns the waitlist order and the enrolled pair.
async function fullCourseWithWaitlist(dir: string): Promise<{ waitlist: string[]; enrolled: string[] }> {
  await runParallel(range(1, 10).map((u) => ['enroll', u]), dir);
  const state = assertConsistent(dir);
  return { waitlist: state.waitlist.map((w) => w.learnerId), enrolled: state.enrolled.map((e) => e.learnerId) };
}

test('1 capacity holds under parallel enroll', async () => {
  const dir = makeConcurrencyData();
  const results = await runParallel(range(1, 10).map((u) => ['enroll', u]), dir);
  assert.equal(results.filter((r) => r.code === 'ENROLLED').length, 2);
  assert.equal(results.filter((r) => r.code === 'WAITLISTED').length, 8);
  const positions = results.filter((r) => r.code === 'WAITLISTED').map((r) => r.position).sort((a, b) => a - b);
  assert.deepEqual(positions, [1, 2, 3, 4, 5, 6, 7, 8]);
  const state = assertConsistent(dir);
  assert.equal(state.enrolled.length, 2);
  assert.equal(state.waitlist.length, 8);
  // The returned position matches the place in the final waitlist.
  results.forEach((r, i) => {
    if (r.code === 'WAITLISTED') assert.equal(state.waitlist[r.position - 1].learnerId, range(1, 10)[i]);
  });
});

test('2 duplicate requests create one record', async () => {
  const dir = makeConcurrencyData();
  const results = await runParallel(Array.from({ length: 6 }, () => ['enroll', 'u01']), dir);
  assert.equal(results.filter((r) => r.code === 'ENROLLED').length, 1);
  assert.equal(results.filter((r) => r.code === 'ALREADY_ENROLLED').length, 5);
  const state = assertConsistent(dir);
  assert.deepEqual(state.enrolled.map((e) => e.learnerId), ['u01']);
  assert.deepEqual(state.waitlist, []);
});

test('3 parallel drops promote the waitlist head in order', async () => {
  const dir = makeConcurrencyData();
  const before = await fullCourseWithWaitlist(dir);
  const results = await runParallel(before.enrolled.map((u) => ['drop', u]), dir);
  assert.ok(results.every((r) => r.code === 'DROPPED' && r.ok));
  const promoted = results.map((r) => r.promoted);
  assert.deepEqual([...promoted].sort(), [...before.waitlist.slice(0, 2)].sort());
  assert.equal(new Set(promoted).size, 2, 'a learner was promoted twice');
  const state = assertConsistent(dir);
  const enrolled = state.enrolled.map((e) => e.learnerId);
  assert.equal(enrolled.length, 2);
  assert.deepEqual(enrolled, before.waitlist.slice(0, 2), 'enrolled order differs from waitlist order');
  assert.deepEqual(state.waitlist.map((w) => w.learnerId), before.waitlist.slice(2));
});

test('4 mixed load keeps every invariant', async () => {
  const dir = makeConcurrencyData();
  await runSequential(range(1, 8).map((u) => ['enroll', u]), dir); // u01,u02 enrolled; u03..u08 waitlisted
  const startWaitlist = readState(dir).waitlist.map((w) => w.learnerId);
  const commands = [...range(9, 12).map((u) => ['enroll', u]), ['drop', 'u01'], ['drop', 'u02']];
  const results = await runParallel(commands, dir);
  const state = assertConsistent(dir);
  const enrolled = state.enrolled.map((e) => e.learnerId);
  const promoted = results.filter((r) => r.code === 'DROPPED').map((r) => r.promoted).filter(Boolean);
  assert.ok(promoted.every((p) => startWaitlist.includes(p)), 'promoted learner did not come from the starting waitlist');
  assert.ok(promoted.every((p) => enrolled.includes(p)), 'promoted learner is not enrolled');
  const order = (list: string[]) => startWaitlist.filter((u) => list.includes(u));
  assert.deepEqual(enrolled.filter((u) => startWaitlist.includes(u)), order(enrolled), 'enrolled order differs from starting waitlist order');
  assert.deepEqual(promoted.slice().sort(), startWaitlist.slice(0, promoted.length).sort(), 'promoted are not the earliest waiters');
});
