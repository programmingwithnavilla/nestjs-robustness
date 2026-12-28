import { ExponentialBackoff } from './exponential-backoff.js';

describe('ExponentialBackoff', () => {
  it('doubles until the maximum and remains bounded for huge attempts', () => {
    const backoff = new ExponentialBackoff({
      baseDelayMs: 100,
      maxDelayMs: 250,
      jitter: 'none',
    });

    expect([1, 2, 3, 4].map((attempt) => backoff.delayFor(attempt))).toEqual([
      100, 200, 250, 250,
    ]);
    expect(backoff.delayFor(Number.MAX_SAFE_INTEGER)).toBe(250);
  });

  it('supports deterministic full and equal jitter', () => {
    const full = new ExponentialBackoff({ random: () => 0 });
    const equal = new ExponentialBackoff({ jitter: 'equal', random: () => 0 });
    expect(full.delayFor(2)).toBe(0);
    expect(equal.delayFor(2)).toBe(100);
    expect(new ExponentialBackoff({ random: () => 0.999999 }).delayFor(2)).toBe(
      200,
    );
  });

  it('validates delay, attempts and a custom random source', () => {
    expect(
      () => new ExponentialBackoff({ baseDelayMs: 100, maxDelayMs: 50 }),
    ).toThrow(RangeError);
    const backoff = new ExponentialBackoff({ random: () => 1 });
    expect(() => backoff.delayFor(0)).toThrow(RangeError);
    expect(() => backoff.delayFor(1)).toThrow(RangeError);
  });
});
