import { messages } from './messages.ts';
import type { Result, TransactionContext } from './types.ts';

// Read-only view of the offering. Never saves.
export class StatusHandler {
  async handle(ctx: TransactionContext): Promise<Result> {
    return {
      ok: true,
      code: 'STATUS',
      courseId: ctx.offering.courseId,
      capacity: ctx.offering.capacity,
      seatsUsed: ctx.state.enrolled.length,
      enrolled: ctx.state.enrolled.map((e) => e.learnerId),
      waitlist: ctx.state.waitlist.map((w) => w.learnerId),
      message: messages.status(
        ctx.offering.courseId,
        ctx.state.enrolled.length,
        ctx.offering.capacity,
        ctx.state.waitlist.length,
      ),
    };
  }
}
