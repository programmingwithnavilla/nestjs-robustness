export class RetryTimeoutError extends Error {
  constructor(
    readonly scope: 'attempt' | 'total',
    readonly timeoutMs: number,
  ) {
    super(`Timeout occurred in ${scope} scope after ${timeoutMs} ms`);
    this.name = 'RetryTimeoutError';
  }
}
