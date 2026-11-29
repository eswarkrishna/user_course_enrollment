import test from 'node:test';
import assert from 'node:assert/strict';
import { messages } from '../src/core/messages.ts';

test('2 every message renders the exact documented text', () => {
  assert.equal(messages.enrolled('alice'), 'alice is enrolled.');
  assert.equal(messages.waitlisted('carol', 2), 'The course is full. carol is on the waitlist at position 2.');
  assert.equal(messages.alreadyEnrolled('alice'), 'alice is already enrolled. Nothing changed.');
  assert.equal(messages.alreadyWaitlisted('carol'), 'carol is already on the waitlist. Nothing changed.');
  assert.equal(
    messages.prerequisiteNotMet('erin', ['CS101', 'MATH101']),
    'erin has not completed the required course(s): CS101, MATH101. Not enrolled and not waitlisted.',
  );
  assert.equal(
    messages.notEnrolled('alice'),
    'alice is not currently enrolled, so there is nothing to drop. Nothing changed.',
  );
  assert.equal(messages.unknownLearner('zed'), 'No learner with ID zed was found in learners.json. Check the spelling.');
  assert.equal(
    messages.invalidRequest(),
    'Learner ID must be letters, digits, - or _ (for example: alice). Run with --help for usage.',
  );
  assert.equal(
    messages.lockTimeout('/d/state.json.lock'),
    'Another operation is using the data and did not finish in time. Try again in a few seconds. If it keeps happening, see the runbook section on LOCK_TIMEOUT (lock file: /d/state.json.lock).',
  );
  assert.equal(
    messages.stateCorrupt('/d/state.json'),
    'The state file /d/state.json could not be read. It has not been changed. See the runbook section on STATE_CORRUPT.',
  );
  assert.equal(
    messages.status('CS201', 1, 2, 3),
    'CS201: 1 of 2 seats taken, 3 on the waitlist.',
  );
  assert.equal(
    messages.internalError('disk on fire'),
    'Something unexpected went wrong: disk on fire. Please send this output to the developer.',
  );
});

test('2b dropped message adds promoted, also promoted and removed parts only when they apply', () => {
  assert.equal(messages.dropped('alice', [], []), 'alice has dropped.');
  assert.equal(messages.dropped('alice', ['carol'], []), 'alice has dropped. carol was promoted from the waitlist.');
  assert.equal(
    messages.dropped('alice', ['carol', 'dave', 'frank'], []),
    'alice has dropped. carol was promoted from the waitlist. Also promoted: dave, frank.',
  );
  assert.equal(
    messages.dropped('bob', [], ['dave']),
    'bob has dropped. Removed from the waitlist because prerequisites are no longer met: dave.',
  );
  assert.equal(
    messages.dropped('bob', ['carol'], ['dave', 'erin']),
    'bob has dropped. carol was promoted from the waitlist. Removed from the waitlist because prerequisites are no longer met: dave, erin.',
  );
});

test('2c no message is empty', () => {
  const all = [
    messages.enrolled('a'), messages.waitlisted('a', 1), messages.dropped('a', [], []),
    messages.alreadyEnrolled('a'), messages.alreadyWaitlisted('a'), messages.prerequisiteNotMet('a', ['X']),
    messages.notEnrolled('a'), messages.unknownLearner('a'), messages.invalidRequest(),
    messages.lockTimeout('p'), messages.stateCorrupt('p'), messages.status('C', 0, 1, 0), messages.internalError('d'),
  ];
  assert.ok(all.every((m) => m.length > 0));
});
