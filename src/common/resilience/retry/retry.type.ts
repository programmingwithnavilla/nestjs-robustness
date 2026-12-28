import type { JitterStrategy } from '../exponential-backoff/exponential-backoff.type.js';

export type RetryOperation<T> = (signal: AbortSignal) => Promise<T>;

export interface RetryContext {
  readonly attempt: number;
  readonly maxAttempts: number;
}

export interface RetryEvent extends RetryContext {
  readonly error: unknown;
  readonly delayMs: number;
}

export interface RetryOptions {
  readonly maxAttempts?: number;
  readonly attemptTimeoutMs?: number;
  readonly totalTimeoutMs?: number;

  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly jitter?: JitterStrategy;
  readonly random?: () => number;

  readonly signal?: AbortSignal;

  readonly shouldRetry: (error: unknown, context: RetryContext) => boolean;

  readonly getMinimumDelayMs?: (
    error: unknown,
    context: RetryContext,
  ) => number | undefined;

  readonly onRetry?: (event: RetryEvent) => void;
}
