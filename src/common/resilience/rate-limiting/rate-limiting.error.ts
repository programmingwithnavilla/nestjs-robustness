export class RateLimitRejectedError extends Error {
  constructor(readonly retryAfterMs: number) {
    super(`Rate limit exceeded; retry after ${retryAfterMs} ms`);
    this.name = 'RateLimitRejectedError';
  }
}
