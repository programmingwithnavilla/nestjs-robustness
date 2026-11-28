export type CircuitStatus = 'Closed' | 'Open' | 'HalfOpen';

export interface CircuitBreakerOptions {
  readonly failureThreshold?: number;
  readonly openDurationMs?: number;
  readonly shouldCountFailure: (error: unknown) => boolean;
}
