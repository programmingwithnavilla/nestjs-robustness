import { RateLimitRejectedError } from './rate-limiting.error.js';
import type { RateLimiterOptions } from './rate-limiting.type.js';

export class RateLimiter {
  private readonly capacity: number;
  private readonly refillTokensPerMs: number;
  private readonly clock: () => number;
  private tokens: number;
  private lastRefillAt: number;

  constructor(options: RateLimiterOptions) {
    const { capacity, refillTokensPerSecond } = options;

    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be a positive safe integer');
    }

    if (
      !Number.isFinite(refillTokensPerSecond) ||
      refillTokensPerSecond <= 0 ||
      (capacity / refillTokensPerSecond) * 1000 > Number.MAX_SAFE_INTEGER
    ) {
      throw new RangeError(
        'refillTokensPerSecond must be positive, finite, and support a safe refill duration',
      );
    }

    this.capacity = capacity;
    this.refillTokensPerMs = refillTokensPerSecond / 1000;
    this.clock = options.clock ?? (() => performance.now());
    this.tokens = capacity;
    this.lastRefillAt = this.readClock();
  }

  tryAcquire(cost = 1): boolean {
    this.validateCost(cost);
    this.refill();

    if (this.tokens < cost) {
      return false;
    }

    this.tokens -= cost;
    return true;
  }

  acquire(cost = 1): void {
    if (!this.tryAcquire(cost)) {
      const retryAfterMs = Math.ceil(
        (cost - this.tokens) / this.refillTokensPerMs,
      );
      throw new RateLimitRejectedError(retryAfterMs);
    }
  }

  async execute<T>(operation: () => T | Promise<T>, cost = 1): Promise<T> {
    this.acquire(cost);
    return await operation();
  }

  private validateCost(cost: number): void {
    if (!Number.isSafeInteger(cost) || cost < 1 || cost > this.capacity) {
      throw new RangeError(
        'cost must be a positive integer within the capacity',
      );
    }
  }

  private readClock(): number {
    const now = this.clock();
    if (!Number.isFinite(now)) {
      throw new RangeError('clock must return a finite time in milliseconds');
    }
    return now;
  }

  private refill(): void {
    const now = this.readClock();
    if (now <= this.lastRefillAt) {
      return;
    }

    const elapsedMs = now - this.lastRefillAt;
    this.tokens = Math.min(
      this.capacity,
      this.tokens + elapsedMs * this.refillTokensPerMs,
    );
    this.lastRefillAt = now;
  }
}
