import { BulkheadRejectedError } from './bulkhead.error.js';

export class Bulkhead {
  private activeCount = 0;
  constructor(private readonly maxConcurrency: number = 2) {
    if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency < 1) {
      throw new RangeError('maxConcurrency must be a positive safe integer');
    }
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.activeCount >= this.maxConcurrency) {
      throw new BulkheadRejectedError();
    }
    this.activeCount++;
    try {
      return await operation();
    } finally {
      this.activeCount--;
    }
  }
}
