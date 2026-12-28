export interface IdempotencyOptions {
  readonly ttlMs?: number;
  readonly maxEntries?: number;
  /** Optional clock providing finite, monotonically non-decreasing milliseconds. */
  readonly now?: () => number;
}

export type IdempotencyOperation<T> = () => T | PromiseLike<T>;
