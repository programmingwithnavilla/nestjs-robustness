export type TimeoutOperation<T> = (signal: AbortSignal) => T | PromiseLike<T>;

export interface TimeoutOptions {
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
}
