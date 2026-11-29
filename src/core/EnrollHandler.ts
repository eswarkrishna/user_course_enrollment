import type { Clock, StateRepository } from './ports.ts';
import type { EligibilityPolicy } from './EligibilityPolicy.ts';
import { Roster } from './Roster.ts';
import type { Result, TransactionContext } from './types.ts';

// Enroll rules, in the check order of the design (the ID format is checked earlier, by the service).
export class EnrollHandler {
  private readonly policy: EligibilityPolicy;
  private readonly repository: StateRepository;
  private readonly clock: Clock;

  constructor(policy: EligibilityPolicy, repository: StateRepository, clock: Clock) {
    this.policy = policy;
    this.repository = repository;
    this.clock = clock;
  }

  async handle(ctx: TransactionContext, id: string): Promise<Result> {
    const learner = ctx.learners.find((l) => l.learnerId === id);
    if (!learner) return { ok: false, code: 'UNKNOWN_LEARNER', message: `Unknown learner: ${id}.` };
    const roster = new Roster(ctx.state);
    if (roster.isEnrolled(id)) return { ok: false, code: 'ALREADY_ENROLLED', message: `${id} is already enrolled.` };
    if (roster.isWaitlisted(id)) return { ok: false, code: 'ALREADY_WAITLISTED', message: `${id} is already on the waitlist.` };
    if (!this.policy.isEligible(learner, ctx.offering)) {
      return { ok: false, code: 'PREREQUISITE_NOT_MET', message: `${id} has not completed the prerequisites.` };
    }
    const now = this.clock.now();
    if (roster.seatsFree(ctx.offering.capacity) > 0) {
      roster.addEnrolled(id, now);
      await this.repository.saveState(roster.toState());
      return { ok: true, code: 'ENROLLED', learnerId: id };
    }
    const position = roster.addWaitlisted(id, now);
    await this.repository.saveState(roster.toState());
    return { ok: true, code: 'WAITLISTED', learnerId: id, position };
  }
}
