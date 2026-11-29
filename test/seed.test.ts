import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const readJson = (name: string): any => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));

test('offering.json has the expected shape and values', () => {
  const offering = readJson('offering.json');
  assert.equal(typeof offering.courseId, 'string');
  assert.ok(offering.courseId.length > 0);
  assert.ok(Number.isInteger(offering.capacity) && offering.capacity >= 1);
  assert.ok(Array.isArray(offering.prerequisites));
  assert.ok(offering.prerequisites.every((p: unknown) => typeof p === 'string'));
  assert.deepEqual(offering, { courseId: 'CS201', capacity: 2, prerequisites: ['CS101'] });
});

test('learners.json has six unique learners with valid IDs', () => {
  const learners = readJson('learners.json');
  assert.ok(Array.isArray(learners));
  assert.equal(learners.length, 6);
  const ids = learners.map((l: any) => l.learnerId);
  assert.equal(new Set(ids).size, ids.length, 'learner IDs must be unique');
  for (const learner of learners) {
    assert.match(learner.learnerId, /^[A-Za-z0-9_-]+$/);
    assert.ok(Array.isArray(learner.completedCourses));
    assert.ok(learner.completedCourses.every((c: unknown) => typeof c === 'string'));
  }
  assert.deepEqual(ids, ['alice', 'bob', 'carol', 'dave', 'erin', 'frank']);
});

test('at least one learner meets the prerequisites and erin does not', () => {
  const { prerequisites } = readJson('offering.json');
  const learners = readJson('learners.json');
  const eligible = (l: any) => prerequisites.every((p: string) => l.completedCourses.includes(p));
  assert.ok(learners.some(eligible), 'expected at least one eligible learner');
  assert.ok(learners.some((l: any) => !eligible(l)), 'expected at least one ineligible learner');
  const erin = learners.find((l: any) => l.learnerId === 'erin');
  assert.ok(erin && !eligible(erin), 'erin must be the ineligible learner');
  assert.deepEqual(learners.filter((l: any) => !eligible(l)).map((l: any) => l.learnerId), ['erin']);
});
