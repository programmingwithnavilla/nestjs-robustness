import {
  IdempotencyCapacityError,
  IdempotencyConflictError,
} from './idempotency.error.js';
import type {
  IdempotencyOperation,
  IdempotencyOptions,
} from './idempotency.type.js';

interface Entry<T> {
  readonly fingerprint: string;
  readonly promise: Promise<T>;
  completedAt: number | 'pending' | 'unknown';
}

/** Deduplicates work within this process. Successful results expire after completion. */
export class Idempotency<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private lastNow = -Infinity;

  constructor(options: IdempotencyOptions = {}) {
    this.ttlMs = options.ttlMs ?? 60_000;
    this.maxEntries = options.maxEntries ?? 1_000;
    this.now = options.now ?? (() => performance.now());

    if (!Number.isSafeInteger(this.ttlMs) || this.ttlMs < 1) {
      throw new RangeError('ttlMs must be a positive safe integer');
    }

    if (!Number.isSafeInteger(this.maxEntries) || this.maxEntries < 1) {
      throw new RangeError('maxEntries must be a positive safe integer');
    }
  }

  // The caller supplies a stable fingerprint of all request-defining inputs.
  async execute(
    key: string,
    fingerprint: string,
    operation: IdempotencyOperation<T>,
  ): Promise<T> {
    if (key.trim().length === 0 || fingerprint.length === 0) {
      throw new TypeError('Idempotency key and fingerprint must be non-empty');
    }

    const now = this.readNow();
    const existing = this.entries.get(key);

    if (existing) {
      if (this.isExpired(existing, now)) {
        this.entries.delete(key);
      } else {
        if (existing.fingerprint !== fingerprint) {
          throw new IdempotencyConflictError();
        }
        return existing.promise;
      }
    }

    if (this.entries.size >= this.maxEntries) {
      this.removeExpired(now);
      if (this.entries.size >= this.maxEntries) {
        throw new IdempotencyCapacityError();
      }
    }

    const promise = Promise.resolve()
      .then(operation)
      .then(
        (value) => {
          try {
            entry.completedAt = this.readNow();
          } catch {
            // Preserve a completed operation even if the configured clock fails.
            entry.completedAt = 'unknown';
          }
          return value;
        },
        (error: unknown) => {
          this.entries.delete(key);
          throw error;
        },
      );

    const entry: Entry<T> = {
      fingerprint,
      promise,
      completedAt: 'pending',
    };
    this.entries.set(key, entry);

    return promise;
  }

  private removeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (this.isExpired(entry, now)) {
        this.entries.delete(key);
      }
    }
  }

  private isExpired(entry: Entry<T>, now: number): boolean {
    if (entry.completedAt === 'pending') {
      return false;
    }
    if (entry.completedAt === 'unknown') {
      // Start retention at the first trustworthy observation after completion.
      entry.completedAt = now;
    }
    return now - entry.completedAt >= this.ttlMs;
  }

  private readNow(): number {
    const now = this.now();
    if (!Number.isFinite(now) || now < this.lastNow) {
      throw new RangeError('Idempotency clock must be finite and monotonic');
    }
    this.lastNow = now;
    return now;
  }
}
