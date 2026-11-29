import type { Clock, StateRepository } from './ports.ts';
import type { EligibilityPolicy } from './EligibilityPolicy.ts';
import { messages } from './messages.ts';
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
    if (!learner) return { ok: false, code: 'UNKNOWN_LEARNER', message: messages.unknownLearner(id) };
    const roster = new Roster(ctx.state);
    if (roster.isEnrolled(id)) return { ok: false, code: 'ALREADY_ENROLLED', message: messages.alreadyEnrolled(id) };
    if (roster.isWaitlisted(id)) return { ok: false, code: 'ALREADY_WAITLISTED', message: messages.alreadyWaitlisted(id) };
    if (!this.policy.isEligible(learner, ctx.offering)) {
      const missing = this.policy.missingPrerequisites(learner, ctx.offering);
      return { ok: false, code: 'PREREQUISITE_NOT_MET', message: messages.prerequisiteNotMet(id, missing), missing };
    }
    const now = this.clock.now();
    if (roster.seatsFree(ctx.offering.capacity) > 0) {
      roster.addEnrolled(id, now);
      await this.repository.saveState(roster.toState());
      return { ok: true, code: 'ENROLLED', learnerId: id, message: messages.enrolled(id) };
    }
    const position = roster.addWaitlisted(id, now);
    await this.repository.saveState(roster.toState());
    return { ok: true, code: 'WAITLISTED', learnerId: id, position, message: messages.waitlisted(id, position) };
  }
}
