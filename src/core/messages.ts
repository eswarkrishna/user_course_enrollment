// The only place that holds user-facing message text: one plain-language message per result code.
const list = (items: string[]): string => items.join(', ');

export const messages = {
  enrolled: (id: string): string => `${id} is enrolled.`,
  waitlisted: (id: string, position: number): string =>
    `The course is full. ${id} is on the waitlist at position ${position}.`,
  dropped: (id: string, promoted: string[], removed: string[]): string => {
    let text = `${id} has dropped.`;
    if (promoted.length > 0) text += ` ${promoted[0]} was promoted from the waitlist.`;
    if (promoted.length > 1) text += ` Also promoted: ${list(promoted.slice(1))}.`;
    if (removed.length > 0) {
      text += ` Removed from the waitlist because prerequisites are no longer met: ${list(removed)}.`;
    }
    return text;
  },
  alreadyEnrolled: (id: string): string => `${id} is already enrolled. Nothing changed.`,
  alreadyWaitlisted: (id: string): string => `${id} is already on the waitlist. Nothing changed.`,
  prerequisiteNotMet: (id: string, missing: string[]): string =>
    `${id} has not completed the required course(s): ${list(missing)}. Not enrolled and not waitlisted.`,
  notEnrolled: (id: string): string =>
    `${id} is not currently enrolled, so there is nothing to drop. Nothing changed.`,
  unknownLearner: (id: string): string => `No learner with ID ${id} was found in learners.json. Check the spelling.`,
  invalidRequest: (): string =>
    'Learner ID must be letters, digits, - or _ (for example: alice). Run with --help for usage.',
  lockTimeout: (path: string): string =>
    `Another operation is using the data and did not finish in time. Try again in a few seconds. If it keeps happening, see the runbook section on LOCK_TIMEOUT (lock file: ${path}).`,
  stateCorrupt: (path: string): string =>
    `The state file ${path} could not be read. It has not been changed. See the runbook section on STATE_CORRUPT.`,
  status: (courseId: string, seatsUsed: number, capacity: number, waitlistLength: number): string =>
    `${courseId}: ${seatsUsed} of ${capacity} seats taken, ${waitlistLength} on the waitlist.`,
  internalError: (detail: string): string =>
    `Something unexpected went wrong: ${detail}. Please send this output to the developer.`,
};
