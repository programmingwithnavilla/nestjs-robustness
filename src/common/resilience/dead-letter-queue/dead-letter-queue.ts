import { randomUUID } from 'node:crypto';
import {
  DeadLetterBusyError,
  DeadLetterNotFoundError,
  DeadLetterQueueCapacityError,
} from './dead-letter-queue.error.js';
import type {
  DeadLetter,
  DeadLetterProcessor,
  DeadLetterQueueOptions,
} from './dead-letter-queue.type.js';

interface Entry<T> {
  letter: DeadLetter<T>;
  redriving: boolean;
}

/** In-memory queue for failed messages retained until redrive, discard, or expiration. */
export class DeadLetterQueue<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly retentionMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private lastNow = -Infinity;

  constructor(options: DeadLetterQueueOptions = {}) {
    this.retentionMs = options.retentionMs ?? 24 * 60 * 60 * 1000;
    this.maxEntries = options.maxEntries ?? 1_000;
    this.now = options.now ?? (() => performance.now());

    if (!Number.isSafeInteger(this.retentionMs) || this.retentionMs < 1) {
      throw new RangeError('retentionMs must be a positive safe integer');
    }
    if (!Number.isSafeInteger(this.maxEntries) || this.maxEntries < 1) {
      throw new RangeError('maxEntries must be a positive safe integer');
    }
  }

  capture(message: T, error: unknown, deliveryAttempts = 1): DeadLetter<T> {
    if (!Number.isSafeInteger(deliveryAttempts) || deliveryAttempts < 1) {
      throw new RangeError('deliveryAttempts must be a positive safe integer');
    }

    const now = this.readNow();
    this.removeExpired(now);
    if (this.entries.size >= this.maxEntries) {
      throw new DeadLetterQueueCapacityError();
    }

    const letter: DeadLetter<T> = {
      id: randomUUID(),
      message,
      originalError: error,
      lastError: error,
      deliveryAttempts,
      redriveAttempts: 0,
      capturedAt: now,
      lastFailedAt: now,
    };
    this.entries.set(letter.id, {
      letter,
      redriving: false,
    });

    return { ...letter };
  }

  list(): readonly DeadLetter<T>[] {
    this.removeExpired(this.readNow());
    return Array.from(this.entries.values(), ({ letter }) => ({ ...letter }));
  }

  get(id: string): DeadLetter<T> | undefined {
    const entry = this.getEntry(id);
    return entry && { ...entry.letter };
  }

  discard(id: string): boolean {
    const entry = this.getEntry(id);
    if (!entry) {
      return false;
    }
    if (entry.redriving) {
      throw new DeadLetterBusyError(id);
    }
    return this.entries.delete(id);
  }

  async redrive<R>(
    id: string,
    processor: DeadLetterProcessor<T, R>,
  ): Promise<R> {
    const entry = this.getEntry(id);
    if (!entry) {
      throw new DeadLetterNotFoundError(id);
    }
    if (entry.redriving) {
      throw new DeadLetterBusyError(id);
    }

    entry.redriving = true;
    entry.letter = {
      ...entry.letter,
      redriveAttempts: entry.letter.redriveAttempts + 1,
    };

    try {
      const result = await processor(entry.letter.message, { ...entry.letter });
      this.entries.delete(id);
      return result;
    } catch (error) {
      let failedAt: number | null = null;
      try {
        failedAt = this.readNow();
      } catch {
        // A clock failure must not mask the redrive failure.
      }
      entry.letter = {
        ...entry.letter,
        lastError: error,
        lastFailedAt: failedAt,
      };
      throw error;
    } finally {
      entry.redriving = false;
    }
  }

  private getEntry(id: string): Entry<T> | undefined {
    const entry = this.entries.get(id);
    if (entry && !entry.redriving && this.isExpired(entry, this.readNow())) {
      this.entries.delete(id);
      return undefined;
    }
    return entry;
  }

  private removeExpired(now: number): void {
    for (const [id, entry] of this.entries) {
      if (!entry.redriving && this.isExpired(entry, now)) {
        this.entries.delete(id);
      }
    }
  }

  private isExpired(entry: Entry<T>, now: number): boolean {
    return now - entry.letter.capturedAt >= this.retentionMs;
  }

  private readNow(): number {
    const now = this.now();
    if (!Number.isFinite(now) || now < this.lastNow) {
      throw new RangeError(
        'Dead letter queue clock must be finite and monotonic',
      );
    }
    this.lastNow = now;
    return now;
  }
}
