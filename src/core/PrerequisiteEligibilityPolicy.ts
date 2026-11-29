import type { EligibilityPolicy } from './EligibilityPolicy.ts';
import type { Learner, Offering } from './types.ts';

// Policy P1: eligible only when the learner exists and has completed every prerequisite.
export class PrerequisiteEligibilityPolicy implements EligibilityPolicy {
  isEligible(learner: Learner | undefined, offering: Offering): boolean {
    if (!learner) return false;
    return offering.prerequisites.every((course) => learner.completedCourses.includes(course));
  }
}
