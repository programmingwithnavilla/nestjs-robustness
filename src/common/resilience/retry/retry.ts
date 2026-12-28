import { setTimeout as sleep } from 'node:timers/promises';
import { ExponentialBackoff } from '../exponential-backoff/exponential-backoff.js';
import { runWithSignal } from '../timeout/timeout.js';
import { RetryTimeoutError } from './retry.error.js';
import { resolveRetryPolicy } from './retry.policy.js';
import type {
  RetryContext,
  RetryOperation,
  RetryOptions,
} from './retry.type.js';

/** Operations should honor cancellation and be safe to repeat after a failed attempt. */
export async function retry<T>(
  operation: RetryOperation<T>,
  options: RetryOptions,
): Promise<T> {
  const policy = resolveRetryPolicy(options);
  const backoff = new ExponentialBackoff({
    baseDelayMs: policy.baseDelayMs,
    maxDelayMs: policy.maxDelayMs,
    jitter: options.jitter,
    random: options.random,
  });

  options.signal?.throwIfAborted();

  const totalController = new AbortController();

  const totalError = new RetryTimeoutError('total', policy.totalTimeoutMs);

  const deadline = performance.now() + policy.totalTimeoutMs;

  const runSignal = options.signal
    ? AbortSignal.any([options.signal, totalController.signal])
    : totalController.signal;

  const totalTimer = setTimeout(() => {
    totalController.abort(totalError);
  }, policy.totalTimeoutMs);

  const ensureActive = (): void => {
    if (performance.now() >= deadline) {
      totalController.abort(totalError);
    }

    runSignal.throwIfAborted();
  };

  try {
    for (let attempt = 1; ; attempt += 1) {
      ensureActive();

      const context: RetryContext = {
        attempt,
        maxAttempts: policy.maxAttempts,
      };

      const attemptController = new AbortController();

      const attemptSignal = AbortSignal.any([
        runSignal,
        attemptController.signal,
      ]);

      const attemptError = new RetryTimeoutError(
        'attempt',
        policy.attemptTimeoutMs,
      );

      const attemptDeadline = performance.now() + policy.attemptTimeoutMs;

      const attemptTimer = setTimeout(() => {
        attemptController.abort(attemptError);
      }, policy.attemptTimeoutMs);

      let failure: unknown;

      try {
        const result = await runWithSignal(operation, attemptSignal);

        ensureActive();

        if (performance.now() >= attemptDeadline) {
          attemptController.abort(attemptError);
        }

        attemptSignal.throwIfAborted();

        return result;
      } catch (error) {
        ensureActive();

        if (performance.now() >= attemptDeadline) {
          attemptController.abort(attemptError);
        }

        failure = attemptSignal.aborted ? attemptSignal.reason : error;

        if (
          attempt >= policy.maxAttempts ||
          !options.shouldRetry(failure, context)
        ) {
          throw failure;
        }
      } finally {
        clearTimeout(attemptTimer);
      }

      const jitterMs = backoff.delayFor(attempt);

      const minimumDelayMs = options.getMinimumDelayMs?.(failure, context) ?? 0;

      if (!Number.isSafeInteger(minimumDelayMs) || minimumDelayMs < 0) {
        throw new RangeError(
          'Minimum retry delay must be a non-negative safe integer',
        );
      }

      const delayMs = Math.max(jitterMs, minimumDelayMs);

      ensureActive();

      if (delayMs >= deadline - performance.now()) {
        throw failure;
      }

      options.onRetry?.({
        ...context,
        error: failure,
        delayMs,
      });

      ensureActive();

      try {
        await sleep(delayMs, undefined, {
          signal: runSignal,
        });
      } catch (error) {
        runSignal.throwIfAborted();
        throw error;
      }
    }
  } finally {
    clearTimeout(totalTimer);
  }
}
