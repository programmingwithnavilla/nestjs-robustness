export type { CircuitStatus } from '../common/resilience/circuit-breaker/circuit-breaker.type.js';

export enum CircuitBreakerStatus {
  closed = 'CLOSED',
  open = 'OPEN',
  halfOpen = 'HALF-OPEN',
}
