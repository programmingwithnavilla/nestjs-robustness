import type { DegradationAttempt } from './graceful-degradation.type.js';

export class GracefulDegradationExhaustedError extends AggregateError {
  constructor(readonly attempts: readonly DegradationAttempt[]) {
    super(
      attempts.flatMap((attempt) =>
        attempt.outcome === 'failed' ? [attempt.error] : [],
      ),
      'No degradation tier succeeded',
    );
    this.name = 'GracefulDegradationExhaustedError';
  }
}
