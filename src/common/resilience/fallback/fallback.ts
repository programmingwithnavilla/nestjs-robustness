import { FallbackFailedError } from './fallback.error.js';
import type { FallbackOperation, FallbackOptions } from './fallback.type.js';

export class Fallback {
  constructor(private readonly options: FallbackOptions) {}

  async execute<T>(
    operation: () => T | Promise<T>,
    fallback: FallbackOperation<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (!this.options.shouldFallback(error)) {
        throw error;
      }

      try {
        return await fallback(error);
      } catch (fallbackError) {
        throw new FallbackFailedError(error, fallbackError);
      }
    }
  }
}
