import type { Learner, Offering } from './types.ts';

export interface EligibilityPolicy {
  isEligible(learner: Learner | undefined, offering: Offering): boolean;
  // Required courses the learner has not completed (all of them when the learner is unknown).
  missingPrerequisites(learner: Learner | undefined, offering: Offering): string[];
}
