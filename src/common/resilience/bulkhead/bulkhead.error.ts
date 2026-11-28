export class BulkheadRejectedError extends Error {
  constructor() {
    super('Bulkhead capacity is full');
    this.name = 'BulkheadRejectedError';
  }
}
