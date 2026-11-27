export type CircuitStatus = 'Closed' | 'Open' | 'HalfOpen';

export enum CircuitBreakerStatus {
  closed = 'CLOSED',
  open = 'OPEN',
  halfOpen = 'HALF-OPEN',
}
