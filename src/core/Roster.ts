import type { EnrollmentState, WaitlistEntry } from './types.ts';

// Owns the enrolled list and the FIFO waitlist and refuses to put a learner in both places twice.
export class Roster {
  private readonly state: EnrollmentState;

  constructor(state: EnrollmentState) {
    this.state = state;
  }

  isEnrolled(id: string): boolean {
    return this.state.enrolled.some((e) => e.learnerId === id);
  }

  isWaitlisted(id: string): boolean {
    return this.state.waitlist.some((w) => w.learnerId === id);
  }

  seatsFree(capacity: number): number {
    return capacity - this.state.enrolled.length;
  }

  hasWaitlist(): boolean {
    return this.state.waitlist.length > 0;
  }

  addEnrolled(id: string, at: string): void {
    this.assertNew(id);
    this.state.enrolled.push({ learnerId: id, enrolledAt: at });
  }

  // Returns the 1-based position on the waitlist.
  addWaitlisted(id: string, at: string): number {
    this.assertNew(id);
    this.state.waitlist.push({ learnerId: id, joinedAt: at, seq: this.state.nextSeq });
    this.state.nextSeq += 1;
    return this.state.waitlist.length;
  }

  removeEnrolled(id: string): boolean {
    const before = this.state.enrolled.length;
    this.state.enrolled = this.state.enrolled.filter((e) => e.learnerId !== id);
    return this.state.enrolled.length < before;
  }

  takeWaitlistHead(): WaitlistEntry | undefined {
    return this.state.waitlist.shift();
  }

  toState(): EnrollmentState {
    return this.state;
  }

  private assertNew(id: string): void {
    if (this.isEnrolled(id) || this.isWaitlisted(id)) {
      throw new Error(`Learner ${id} is already on the roster`);
    }
  }
}
