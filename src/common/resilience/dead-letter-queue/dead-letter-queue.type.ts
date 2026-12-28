export interface DeadLetterQueueOptions {
  readonly maxEntries?: number;
  /** Retention starts at the initial capture and is not extended by redrive. */
  readonly retentionMs?: number;
  /** Optional clock providing finite, monotonically non-decreasing milliseconds. */
  readonly now?: () => number;
}

export interface DeadLetter<T> {
  readonly id: string;
  readonly message: T;
  readonly originalError: unknown;
  readonly lastError: unknown;
  readonly deliveryAttempts: number;
  readonly redriveAttempts: number;
  /** Timestamps use the queue's monotonic clock in milliseconds. */
  readonly capturedAt: number;
  /** Null if the clock was unavailable when the most recent redrive failed. */
  readonly lastFailedAt: number | null;
}

export type DeadLetterProcessor<T, R> = (
  message: T,
  letter: DeadLetter<T>,
) => R | PromiseLike<R>;
