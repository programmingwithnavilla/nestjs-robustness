export class DeadLetterQueueCapacityError extends Error {
  constructor() {
    super('Dead letter queue capacity is full');
    this.name = 'DeadLetterQueueCapacityError';
  }
}

export class DeadLetterNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`Dead letter ${id} was not found`);
    this.name = 'DeadLetterNotFoundError';
  }
}

export class DeadLetterBusyError extends Error {
  constructor(readonly id: string) {
    super(`Dead letter ${id} is being redriven`);
    this.name = 'DeadLetterBusyError';
  }
}
