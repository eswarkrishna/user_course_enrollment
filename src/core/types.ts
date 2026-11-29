export interface Offering {
  courseId: string;
  capacity: number;
  prerequisites: string[];
}

export interface Learner {
  learnerId: string;
  completedCourses: string[];
}

export interface EnrolledEntry {
  learnerId: string;
  enrolledAt: string;
}

export interface WaitlistEntry {
  learnerId: string;
  joinedAt: string;
  seq: number;
}

export interface EnrollmentState {
  enrolled: EnrolledEntry[];
  waitlist: WaitlistEntry[];
  nextSeq: number;
}

export type ResultCode =
  | 'ENROLLED'
  | 'WAITLISTED'
  | 'DROPPED'
  | 'STATUS'
  | 'ALREADY_ENROLLED'
  | 'ALREADY_WAITLISTED'
  | 'PREREQUISITE_NOT_MET'
  | 'NOT_ENROLLED'
  | 'UNKNOWN_LEARNER'
  | 'INVALID_REQUEST'
  | 'LOCK_TIMEOUT'
  | 'STATE_CORRUPT';

export interface Result {
  ok: boolean;
  code: ResultCode;
  message?: string;
  [detail: string]: unknown;
}

export interface TransactionContext {
  offering: Offering;
  learners: Learner[];
  state: EnrollmentState;
}
