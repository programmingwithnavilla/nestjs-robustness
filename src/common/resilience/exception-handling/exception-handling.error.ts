import type { ExceptionClassification } from './exception-handling.type.js';

export class HandledExceptionError extends Error {
  readonly code: string;

  constructor(classification: ExceptionClassification, cause: unknown) {
    super(classification.message, { cause });
    this.name = 'HandledExceptionError';
    this.code = classification.code;
  }
}
