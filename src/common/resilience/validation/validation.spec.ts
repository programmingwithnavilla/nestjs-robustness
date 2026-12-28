import { describe, expect, it, vi } from 'vitest';
import { ValidationError } from './validation.error.js';
import type { ValidationRule } from './validation.type.js';
import { Validation } from './validation.js';

describe('Validation', () => {
  const requiredViolation = {
    path: 'name',
    code: 'required',
    message: 'Name is required',
  };
  const ageViolation = {
    path: 'age',
    code: 'minimum',
    message: 'Age must be at least eighteen',
  };

  interface Input {
    name: string;
    age: number;
  }

  const rules: ValidationRule<Input>[] = [
    ({ name }) => (name.trim() ? undefined : requiredViolation),
    ({ age }) => (age >= 18 ? undefined : ageViolation),
  ];

  it('collects all violations and exposes them in its typed error', () => {
    const validation = new Validation(rules);
    const invalid = { name: '', age: 17 };

    expect(validation.check(invalid)).toEqual([
      requiredViolation,
      ageViolation,
    ]);
    expect(() => validation.validate(invalid)).toThrow(ValidationError);

    try {
      validation.validate(invalid);
    } catch (error) {
      expect(error).toMatchObject({
        violations: [requiredViolation, ageViolation],
      });
    }
  });

  it('returns the original value after all rules pass', () => {
    const valid = { name: 'Example', age: 18 };
    const validation = new Validation(rules);

    expect(validation.check(valid)).toEqual([]);
    expect(validation.validate(valid)).toBe(valid);
  });

  it('propagates unexpected errors from a rule', () => {
    const error = new Error('Rule failed');
    const rule = vi.fn(() => {
      throw error;
    });
    const validation = new Validation([rule]);

    expect(() => validation.validate('value')).toThrow(error);
  });
});
