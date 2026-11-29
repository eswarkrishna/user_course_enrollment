import type { DropHandler } from './DropHandler.ts';
import type { EnrollHandler } from './EnrollHandler.ts';
import type { LearnerIdValidator } from './LearnerIdValidator.ts';
import type { StatusHandler } from './StatusHandler.ts';
import type { TransactionRunner } from './TransactionRunner.ts';
import { messages } from './messages.ts';
import type { Result } from './types.ts';

// Thin facade: reject bad IDs before touching storage, then run the matching handler in a transaction.
export class EnrollmentService {
  private readonly validator: LearnerIdValidator;
  private readonly runner: TransactionRunner;
  private readonly enrollHandler: EnrollHandler;
  private readonly dropHandler: DropHandler;
  private readonly statusHandler: StatusHandler;

  constructor(
    validator: LearnerIdValidator,
    runner: TransactionRunner,
    enrollHandler: EnrollHandler,
    dropHandler: DropHandler,
    statusHandler: StatusHandler,
  ) {
    this.validator = validator;
    this.runner = runner;
    this.enrollHandler = enrollHandler;
    this.dropHandler = dropHandler;
    this.statusHandler = statusHandler;
  }

  async enroll(id: unknown): Promise<Result> {
    if (!this.validator.isValid(id)) return this.invalid();
    return this.runner.run((ctx) => this.enrollHandler.handle(ctx, id as string));
  }

  async drop(id: unknown): Promise<Result> {
    if (!this.validator.isValid(id)) return this.invalid();
    return this.runner.run((ctx) => this.dropHandler.handle(ctx, id as string));
  }

  async status(): Promise<Result> {
    return this.runner.run((ctx) => this.statusHandler.handle(ctx));
  }

  private invalid(): Result {
    return { ok: false, code: 'INVALID_REQUEST', message: messages.invalidRequest() };
  }
}
