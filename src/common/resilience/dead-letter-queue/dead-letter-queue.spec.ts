import { describe, expect, it, vi } from 'vitest';
import {
  DeadLetterBusyError,
  DeadLetterNotFoundError,
  DeadLetterQueueCapacityError,
} from './dead-letter-queue.error.js';
import { DeadLetterQueue } from './dead-letter-queue.js';

describe('DeadLetterQueue', () => {
  it('preserves a failed redrive, updates diagnostics, and removes only on success', async () => {
    let now = 0;
    const queue = new DeadLetterQueue<string>({ now: () => now });
    const originalError = new Error('delivery');
    const letter = queue.capture('message', originalError, 3);
    const redriveError = new Error('redrive');
    now = 100;
    await expect(
      queue.redrive(letter.id, () => {
        throw redriveError;
      }),
    ).rejects.toBe(redriveError);
    expect(queue.get(letter.id)).toMatchObject({
      message: 'message',
      deliveryAttempts: 3,
      redriveAttempts: 1,
      originalError,
      lastError: redriveError,
      lastFailedAt: 100,
    });

    const processor = vi.fn((message: string) => message.length);
    await expect(queue.redrive(letter.id, processor)).resolves.toBe(7);
    expect(processor).toHaveBeenCalledWith(
      'message',
      expect.objectContaining({ redriveAttempts: 2 }),
    );
    expect(queue.list()).toEqual([]);
    await expect(queue.redrive(letter.id, processor)).rejects.toBeInstanceOf(
      DeadLetterNotFoundError,
    );
  });

  it('prevents concurrent redrive, discard, and eviction during in-flight work', async () => {
    let now = 0;
    const queue = new DeadLetterQueue<string>({
      maxEntries: 1,
      retentionMs: 10,
      now: () => now,
    });
    const letter = queue.capture('message', new Error('delivery'));
    let resolve!: () => void;
    const pending = new Promise<void>((done) => {
      resolve = done;
    });
    const active = queue.redrive(letter.id, () => pending);

    now = 10;
    await expect(queue.redrive(letter.id, () => {})).rejects.toBeInstanceOf(
      DeadLetterBusyError,
    );
    expect(() => queue.discard(letter.id)).toThrow(DeadLetterBusyError);
    expect(() => queue.capture('other', new Error('delivery'))).toThrow(
      DeadLetterQueueCapacityError,
    );

    resolve();
    await active;
    const retained = queue.capture('other', new Error('delivery'));
    now = 20;

    expect(queue.get(retained.id)).toBeUndefined();
    expect(queue.list()).toEqual([]);
  });

  it('preserves the original redrive error when the clock becomes unavailable', async () => {
    let now = 0;
    const queue = new DeadLetterQueue<string>({ now: () => now });
    const letter = queue.capture('message', new Error('delivery'));
    const error = new Error('redrive');

    await expect(
      queue.redrive(letter.id, () => {
        now = Infinity;
        throw error;
      }),
    ).rejects.toBe(error);
    expect(() => queue.list()).toThrow(RangeError);

    now = 1;
    expect(queue.get(letter.id)).toMatchObject({
      lastError: error,
      lastFailedAt: null,
      redriveAttempts: 1,
    });
    await expect(queue.redrive(letter.id, () => 42)).resolves.toBe(42);
  });
});
