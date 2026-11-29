import type { Learner, Offering } from './types.ts';

export interface EligibilityPolicy {
  isEligible(learner: Learner | undefined, offering: Offering): boolean;
}
