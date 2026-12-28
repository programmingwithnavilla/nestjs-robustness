import { ValidationError } from './validation.error.js';
import type { ValidationRule, ValidationViolation } from './validation.type.js';

export class Validation<T> {
  private readonly rules: readonly ValidationRule<T>[];

  constructor(rules: readonly ValidationRule<T>[]) {
    this.rules = [...rules];
  }

  check(value: T): readonly ValidationViolation[] {
    const violations: ValidationViolation[] = [];

    for (const rule of this.rules) {
      const violation = rule(value);
      if (violation !== undefined) {
        violations.push(violation);
      }
    }

    return violations;
  }

  validate(value: T): T {
    const violations = this.check(value);
    if (violations.length > 0) {
      throw new ValidationError(violations);
    }

    return value;
  }
}
