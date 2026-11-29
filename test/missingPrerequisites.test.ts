import test from 'node:test';
import assert from 'node:assert/strict';
import { PrerequisiteEligibilityPolicy } from '../src/core/PrerequisiteEligibilityPolicy.ts';

const offering = { courseId: 'CS201', capacity: 2, prerequisites: ['CS101', 'MATH101'] };
const learner = (completedCourses: string[]) => ({ learnerId: 'a', completedCourses });

test('PrerequisiteEligibilityPolicy lists the missing prerequisites', () => {
  const p = new PrerequisiteEligibilityPolicy();
  assert.deepEqual(p.missingPrerequisites(learner(['CS101']), offering), ['MATH101']);
  assert.deepEqual(p.missingPrerequisites(learner([]), offering), ['CS101', 'MATH101']);
  assert.deepEqual(p.missingPrerequisites(undefined, offering), ['CS101', 'MATH101']);
  assert.deepEqual(p.missingPrerequisites(learner(['CS101', 'MATH101']), offering), []);
  assert.equal(p.isEligible(learner(['CS101']), offering), false);
});
