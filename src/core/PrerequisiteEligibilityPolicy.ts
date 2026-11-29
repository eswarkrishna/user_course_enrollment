import type { EligibilityPolicy } from './EligibilityPolicy.ts';
import type { Learner, Offering } from './types.ts';

// Policy P1: eligible only when the learner exists and has completed every prerequisite.
export class PrerequisiteEligibilityPolicy implements EligibilityPolicy {
  isEligible(learner: Learner | undefined, offering: Offering): boolean {
    if (!learner) return false;
    return this.missingPrerequisites(learner, offering).length === 0;
  }

  missingPrerequisites(learner: Learner | undefined, offering: Offering): string[] {
    const completed = learner?.completedCourses ?? [];
    return offering.prerequisites.filter((course) => !completed.includes(course));
  }
}
