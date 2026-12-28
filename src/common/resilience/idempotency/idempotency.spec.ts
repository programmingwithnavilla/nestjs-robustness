import { describe, expect, it, vi } from 'vitest';
import {
  IdempotencyCapacityError,
  IdempotencyConflictError,
} from './idempotency.error.js';
import { Idempotency } from './idempotency.js';

describe('Idempotency', () => {
  it('shares in-flight work and retains the result until the TTL from completion', async () => {
    let now = 0;
    const policy = new Idempotency<number>({ ttlMs: 100, now: () => now });
    let resolve!: (value: number) => void;
    const pending = new Promise<number>((done) => {
      resolve = done;
    });
    const operation = vi.fn(() => pending);
    const first = policy.execute('key', 'request', operation);
    const duplicate = policy.execute('key', 'request', operation);

    now = 200;
    await expect(
      policy.execute('key', 'other', operation),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(operation).toHaveBeenCalledTimes(1);

    resolve(42);
    await expect(Promise.all([first, duplicate])).resolves.toEqual([42, 42]);

    now = 299;
    await expect(policy.execute('key', 'request', operation)).resolves.toBe(42);
    await expect(
      policy.execute('key', 'other', operation),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(operation).toHaveBeenCalledTimes(1);

    now = 300;
    await expect(policy.execute('key', 'other', () => 10)).resolves.toBe(10);
  });

  it('releases failed work for retry and reclaims only expired entries', async () => {
    let now = 0;
    const policy = new Idempotency<number>({
      ttlMs: 10,
      maxEntries: 1,
      now: () => now,
    });
    const error = new Error('failed');
    let reject!: (reason: unknown) => void;
    const pending = new Promise<number>((_, fail) => {
      reject = fail;
    });
    const first = policy.execute('key', 'request', () => pending);
    const firstOutcome = expect(first).rejects.toBe(error);

    now = 20;
    await expect(
      policy.execute('other', 'request', () => 1),
    ).rejects.toBeInstanceOf(IdempotencyCapacityError);
    reject(error);
    await firstOutcome;

    await expect(policy.execute('key', 'request', () => 2)).resolves.toBe(2);
    await expect(
      policy.execute('other', 'request', () => 1),
    ).rejects.toBeInstanceOf(IdempotencyCapacityError);

    now = 30;
    await expect(policy.execute('other', 'request', () => 1)).resolves.toBe(1);
  });

  it('preserves a completed result when the clock fails and expires after recovery', async () => {
    let now = 5;
    const policy = new Idempotency<number>({ ttlMs: 10, now: () => now });
    const operation = vi.fn(() => {
      now = NaN;
      return 42;
    });

    await expect(policy.execute('key', 'request', operation)).resolves.toBe(42);
    await expect(policy.execute('key', 'request', operation)).rejects.toThrow(
      RangeError,
    );
    now = 4;
    await expect(policy.execute('key', 'request', operation)).rejects.toThrow(
      RangeError,
    );
    now = 50;
    await expect(policy.execute('key', 'request', operation)).resolves.toBe(42);
    expect(operation).toHaveBeenCalledTimes(1);

    now = 60;
    await expect(policy.execute('key', 'request', () => 10)).resolves.toBe(10);
  });
});
