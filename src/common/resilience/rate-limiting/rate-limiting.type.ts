export interface RateLimiterOptions {
  readonly capacity: number;
  readonly refillTokensPerSecond: number;
  readonly clock?: () => number;
}
