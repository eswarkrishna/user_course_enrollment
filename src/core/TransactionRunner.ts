import type { ConfigSource, Lock, StateRepository } from './ports.ts';
import type { Result, TransactionContext } from './types.ts';

const MAPPED_ERRORS = new Set(['STATE_CORRUPT', 'LOCK_TIMEOUT']);

// Runs one operation under the lock with freshly loaded data, and turns known storage errors into results.
export class TransactionRunner {
  private readonly lock: Lock;
  private readonly config: ConfigSource;
  private readonly state: StateRepository;

  constructor(lock: Lock, config: ConfigSource, state: StateRepository) {
    this.lock = lock;
    this.config = config;
    this.state = state;
  }

  async run(fn: (ctx: TransactionContext) => Promise<Result>): Promise<Result> {
    try {
      return await this.lock.withLock(async () => {
        const offering = await this.config.loadOffering();
        const learners = await this.config.loadLearners();
        const state = await this.state.loadState();
        return fn({ offering, learners, state });
      });
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      if (typeof code === 'string' && MAPPED_ERRORS.has(code)) {
        return { ok: false, code: code as 'STATE_CORRUPT' | 'LOCK_TIMEOUT', message: (err as Error).message };
      }
      throw err;
    }
  }
}
