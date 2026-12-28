export class IdempotencyConflictError extends Error {
  constructor() {
    super('Idempotency key is associated with a different request');
    this.name = 'IdempotencyConflictError';
  }
}

export class IdempotencyCapacityError extends Error {
  constructor() {
    super('Idempotency store capacity is full');
    this.name = 'IdempotencyCapacityError';
  }
}
