export class CircuitBreakerRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CircuitBreakerRejectedError';
  }
}
