import { HandledExceptionError } from './exception-handling.error.js';
import type { ExceptionHandlingOptions } from './exception-handling.type.js';

export class ExceptionHandler {
  constructor(private readonly options: ExceptionHandlingOptions) {}

  async execute<T>(operation: () => T | Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const classification = this.options.classify(error);
      if (classification === undefined) {
        throw error;
      }

      throw new HandledExceptionError(classification, error);
    }
  }
}
