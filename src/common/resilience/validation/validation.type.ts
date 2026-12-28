export interface ValidationViolation {
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

export type ValidationRule<T> = (value: T) => ValidationViolation | undefined;
