import type { RetryOptions } from './retry.type.js';

const MAX_TIMER_DELAY_MS = 2 ** 31 - 1; // Maximum delay for setTimeout in milliseconds

type RetryPolicy = Required<
  Pick<
    RetryOptions,
    | 'maxAttempts'
    | 'attemptTimeoutMs'
    | 'totalTimeoutMs'
    | 'baseDelayMs'
    | 'maxDelayMs'
  >
>;

export function resolveRetryPolicy(options: RetryOptions): RetryPolicy {
  const policy: RetryPolicy = {
    maxAttempts: options.maxAttempts ?? 3,
    attemptTimeoutMs: options.attemptTimeoutMs ?? 3_000,
    totalTimeoutMs: options.totalTimeoutMs ?? 10_000,
    baseDelayMs: options.baseDelayMs ?? 100,
    maxDelayMs: options.maxDelayMs ?? 1000,
  };

  for (const [name, value] of Object.entries(policy)) {
    const minimum = name === 'baseDelayMs' || name === 'maxDelayMs' ? 0 : 1;
    const maximum =
      name === 'maxAttempts' ? Number.MAX_SAFE_INTEGER : MAX_TIMER_DELAY_MS;

    if (!Number.isInteger(value) || value < minimum || value > maximum) {
      throw new RangeError(
        `Invalid value for ${name}: ${value}. Must be an integer between ${minimum} and ${maximum}.`,
      );
    }
  }
  if (policy.baseDelayMs > policy.maxDelayMs) {
    throw new RangeError('baseDelayMs must not exceed maxDelayMs');
  }

  return policy;
}
