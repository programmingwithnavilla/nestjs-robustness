export class BulkheadRejectedError extends Error {
  constructor() {
    super('Bulkhead capacity is full');
    this.name = 'BulkheadRejectedError';
  }
}

export class BulkheadQueueTimeoutError extends Error {
  constructor(readonly timeoutMS: number) {
    super(`Bulkhead queue wait timed out after ${timeoutMS} ms`);
    this.name = 'BulkheadQueueTimeoutError';
  }
}
