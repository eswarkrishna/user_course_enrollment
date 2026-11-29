import type { Clock, StateRepository } from './ports.ts';
import { Roster } from './Roster.ts';
import type { WaitlistPromoter } from './WaitlistPromoter.ts';
import type { Result, TransactionContext } from './types.ts';

// Drop rules (P5, P7): only enrolled learners drop; the freed seat is refilled in the same locked step.
export class DropHandler {
  private readonly promoter: WaitlistPromoter;
  private readonly repository: StateRepository;
  private readonly clock: Clock;

  constructor(promoter: WaitlistPromoter, repository: StateRepository, clock: Clock) {
    this.promoter = promoter;
    this.repository = repository;
    this.clock = clock;
  }

  async handle(ctx: TransactionContext, id: string): Promise<Result> {
    const roster = new Roster(ctx.state);
    if (!roster.isEnrolled(id)) return { ok: false, code: 'NOT_ENROLLED', message: `${id} is not enrolled.` };
    roster.removeEnrolled(id);
    const { promoted, removedIneligible } = this.promoter.promote(roster, ctx.offering, ctx.learners, this.clock.now());
    await this.repository.saveState(roster.toState());
    return { ok: true, code: 'DROPPED', learnerId: id, promoted, removedIneligible };
  }
}
