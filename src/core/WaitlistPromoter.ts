import type { EligibilityPolicy } from './EligibilityPolicy.ts';
import type { Roster } from './Roster.ts';
import type { Learner, Offering } from './types.ts';

export interface PromotionOutcome {
  promoted: string[]; // every learner moved to enrolled, in FIFO order
  removedIneligible: string[];
}

// Policies P4 and P8: fill free seats from the waitlist head in FIFO order; an ineligible head is removed.
export class WaitlistPromoter {
  private readonly policy: EligibilityPolicy;

  constructor(policy: EligibilityPolicy) {
    this.policy = policy;
  }

  promote(roster: Roster, offering: Offering, learners: Learner[], now: string): PromotionOutcome {
    const promoted: string[] = [];
    const removedIneligible: string[] = [];
    while (roster.seatsFree(offering.capacity) > 0 && roster.hasWaitlist()) {
      const head = roster.takeWaitlistHead();
      if (!head) break;
      const learner = learners.find((l) => l.learnerId === head.learnerId);
      if (this.policy.isEligible(learner, offering)) {
        roster.addEnrolled(head.learnerId, now);
        promoted.push(head.learnerId);
      } else {
        removedIneligible.push(head.learnerId);
      }
    }
    return { promoted, removedIneligible };
  }
}
