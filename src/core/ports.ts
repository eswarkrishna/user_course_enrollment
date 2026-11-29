import type { EnrollmentState, Learner, Offering } from './types.ts';

export interface ConfigSource {
  loadOffering(): Promise<Offering>;
  loadLearners(): Promise<Learner[]>;
}

export interface StateRepository {
  loadState(): Promise<EnrollmentState>;
  saveState(state: EnrollmentState): Promise<void>;
}

export interface Lock {
  withLock<T>(fn: () => Promise<T>): Promise<T>;
}

export interface Clock {
  now(): string;
}
