import { DropHandler } from './core/DropHandler.ts';
import { EnrollHandler } from './core/EnrollHandler.ts';
import { EnrollmentService } from './core/EnrollmentService.ts';
import { LearnerIdValidator } from './core/LearnerIdValidator.ts';
import { PrerequisiteEligibilityPolicy } from './core/PrerequisiteEligibilityPolicy.ts';
import { StatusHandler } from './core/StatusHandler.ts';
import { TransactionRunner } from './core/TransactionRunner.ts';
import { WaitlistPromoter } from './core/WaitlistPromoter.ts';
import type { Clock, ConfigSource, Lock, StateRepository } from './core/ports.ts';

export interface Ports {
  config: ConfigSource;
  state: StateRepository;
  lock: Lock;
  clock: Clock;
}

// The only place that creates concrete classes and wires them together.
export function createEnrollmentService(ports: Ports): EnrollmentService {
  const policy = new PrerequisiteEligibilityPolicy();
  const promoter = new WaitlistPromoter(policy);
  return new EnrollmentService(
    new LearnerIdValidator(),
    new TransactionRunner(ports.lock, ports.config, ports.state),
    new EnrollHandler(policy, ports.state, ports.clock),
    new DropHandler(promoter, ports.state, ports.clock),
    new StatusHandler(),
  );
}
