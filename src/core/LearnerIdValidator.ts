const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export class LearnerIdValidator {
  isValid(id: unknown): boolean {
    return typeof id === 'string' && ID_PATTERN.test(id);
  }
}
