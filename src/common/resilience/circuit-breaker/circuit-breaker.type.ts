export type CircuitStatus = 'Closed' | 'Open' | 'HalfOpen';

export interface CircuitBreakerSnapshot {
  readonly status: CircuitStatus;
  readonly failureCount: number;
  readonly retryAfterMs: number;
  readonly probeInFlight: boolean;
}

export interface CircuitBreakerOptions {
  readonly failureThreshold?: number;
  readonly openDurationMs?: number;
  readonly shouldCountFailure: (error: unknown) => boolean;
}
