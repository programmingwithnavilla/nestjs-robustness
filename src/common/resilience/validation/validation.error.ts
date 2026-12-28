import type { ValidationViolation } from './validation.type.js';

export class ValidationError extends Error {
  readonly violations: readonly ValidationViolation[];

  constructor(violations: readonly ValidationViolation[]) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.violations = [...violations];
  }
}
