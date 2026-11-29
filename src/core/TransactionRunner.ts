import type { ConfigSource, Lock, StateRepository } from './ports.ts';
import { messages } from './messages.ts';
import type { Result, TransactionContext } from './types.ts';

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
      const known = err as { code?: unknown; path?: unknown; reason?: unknown } | null;
      const where = typeof known?.path === 'string' ? known.path : 'unknown file';
      if (known?.code === 'LOCK_TIMEOUT') return { ok: false, code: 'LOCK_TIMEOUT', message: messages.lockTimeout(where) };
      if (known?.code === 'STATE_CORRUPT') {
        return { ok: false, code: 'STATE_CORRUPT', message: messages.stateCorrupt(where), reason: known.reason };
      }
      throw err;
    }
  }
}
