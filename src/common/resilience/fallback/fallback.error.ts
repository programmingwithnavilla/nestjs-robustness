export class FallbackFailedError extends AggregateError {
  constructor(
    readonly primaryError: unknown,
    readonly fallbackError: unknown,
  ) {
    super(
      [primaryError, fallbackError],
      'Primary and fallback operations failed',
      {
        cause: primaryError,
      },
    );
    this.name = 'FallbackFailedError';
  }
}
