import { describe, expect, it, vi } from 'vitest';
import { RateLimitRejectedError } from './rate-limiting.error.js';
import { RateLimiter } from './rate-limiting.js';

describe('RateLimiter', () => {
  it('allows bursts and refills gradually without accumulating over capacity', () => {
    let now = 0;
    const limiter = new RateLimiter({
      capacity: 2,
      refillTokensPerSecond: 2,
      clock: () => now,
    });

    expect(limiter.tryAcquire(2)).toBe(true);
    expect(limiter.tryAcquire()).toBe(false);

    now = 250;
    expect(limiter.tryAcquire()).toBe(false);
    expect(() => limiter.acquire()).toThrow(RateLimitRejectedError);
    try {
      limiter.acquire();
    } catch (error) {
      expect(error).toMatchObject({ retryAfterMs: 250 });
    }

    now = 500;
    expect(limiter.tryAcquire()).toBe(true);
    expect(limiter.tryAcquire()).toBe(false);

    now = 10_000;
    expect(limiter.tryAcquire(2)).toBe(true);
    expect(limiter.tryAcquire()).toBe(false);
  });

  it('prevents concurrent admissions beyond capacity and does not refund failures', async () => {
    const limiter = new RateLimiter({
      capacity: 1,
      refillTokensPerSecond: 1,
      clock: () => 0,
    });
    const error = new Error('Operation failed');
    const operation = vi.fn(() => Promise.reject(error));

    const first = limiter.execute(operation);
    const second = limiter.execute(operation);

    await expect(first).rejects.toBe(error);
    await expect(second).rejects.toBeInstanceOf(RateLimitRejectedError);
    expect(limiter.tryAcquire()).toBe(false);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('does not refill twice when the clock moves backwards', () => {
    let now = 1000;
    const limiter = new RateLimiter({
      capacity: 1,
      refillTokensPerSecond: 1,
      clock: () => now,
    });

    expect(limiter.tryAcquire()).toBe(true);
    now = 500;
    expect(limiter.tryAcquire()).toBe(false);
    now = 1000;
    expect(limiter.tryAcquire()).toBe(false);
    now = 2000;
    expect(limiter.tryAcquire()).toBe(true);
  });

  it.each([0, -1, 1.5, Infinity, NaN])(
    'rejects invalid capacity %s',
    (capacity) => {
      expect(
        () => new RateLimiter({ capacity, refillTokensPerSecond: 1 }),
      ).toThrow(RangeError);
    },
  );

  it('rejects costs that can never be fulfilled and invalid refill rates', () => {
    const limiter = new RateLimiter({ capacity: 1, refillTokensPerSecond: 1 });

    expect(() => limiter.tryAcquire(2)).toThrow(RangeError);
    expect(
      () => new RateLimiter({ capacity: 1, refillTokensPerSecond: 0 }),
    ).toThrow(RangeError);
  });
});
