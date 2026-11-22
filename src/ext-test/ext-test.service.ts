import { Injectable, Logger } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Users } from './user.interface.js';

const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;
const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
]);

export interface RetryOptions {
  /** Includes the first request. */
  readonly maxAttempts?: number;
  readonly attemptTimeoutMs?: number;
  readonly totalTimeoutMs?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly signal?: AbortSignal;
}

export class UpstreamHttpError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(`User service returned HTTP ${status}`);
    this.name = 'UpstreamHttpError';
  }
}

export class RetryTimeoutError extends Error {
  constructor(
    readonly scope: 'attempt' | 'total',
    readonly timeoutMs: number,
  ) {
    super(`Retry ${scope} timed out after ${timeoutMs}ms`);
    this.name = 'RetryTimeoutError';
  }
}

@Injectable()
export class ExtTestService {
  private readonly logger = new Logger(ExtTestService.name);

  async getUserList(options: RetryOptions = {}): Promise<Users[]> {
    return this.retryFetch(async (signal) => {
      const response = await fetch('https://fakestoreapi.com/users', {
        signal,
      });
      if (!response.ok) {
        const error = new UpstreamHttpError(
          response.status,
          this.parseRetryAfter(response.headers.get('retry-after')),
        );
        // Release an unread error body without replacing the HTTP error.
        await response.body?.cancel().catch(() => undefined);
        throw error;
      }
      const users: unknown = await response.json();
      if (!this.isUserList(users)) {
        throw new TypeError('User service returned an invalid user list');
      }
      return users;
    }, options);
  }

  /** The operation must be idempotent and pass its signal to any I/O. */
  private async retryFetch<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    options: RetryOptions = {},
  ): Promise<T> {
    const policy = {
      maxAttempts: options.maxAttempts ?? 3,
      attemptTimeoutMs: options.attemptTimeoutMs ?? 3_000,
      totalTimeoutMs: options.totalTimeoutMs ?? 10_000,
      baseDelayMs: options.baseDelayMs ?? 250,
      maxDelayMs: options.maxDelayMs ?? 2_000,
    };
    this.validatePolicy(policy);
    options.signal?.throwIfAborted();

    const totalController = new AbortController();
    const totalError = new RetryTimeoutError('total', policy.totalTimeoutMs);
    const deadline = performance.now() + policy.totalTimeoutMs;
    const totalTimer = setTimeout(
      () => totalController.abort(totalError),
      policy.totalTimeoutMs,
    );
    const runSignal = options.signal
      ? AbortSignal.any([options.signal, totalController.signal])
      : totalController.signal;
    const ensureActive = () => {
      if (performance.now() >= deadline) totalController.abort(totalError);
      runSignal.throwIfAborted();
    };

    try {
      for (let attempt = 1; ; attempt += 1) {
        ensureActive();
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
        const attemptTimer = setTimeout(
          () => attemptController.abort(attemptError),
          policy.attemptTimeoutMs,
        );
        let failure: unknown;

        try {
          const result = await this.runWithSignal(operation, attemptSignal);
          ensureActive();
          // Promise microtasks may finish before an overdue timer is dispatched.
          if (performance.now() >= attemptDeadline) {
            attemptController.abort(attemptError);
          }
          attemptSignal.throwIfAborted();
          return result;
        } catch (error) {
          ensureActive();
          if (attempt >= policy.maxAttempts || !this.isRetryable(error)) {
            throw error;
          }
          failure = error;
        } finally {
          clearTimeout(attemptTimer);
        }

        const backoffCap = Math.min(
          policy.maxDelayMs,
          policy.baseDelayMs * 2 ** Math.min(attempt - 1, 31),
        );
        const jitterMs = Math.floor(Math.random() * (backoffCap + 1));
        const retryAfterMs =
          failure instanceof UpstreamHttpError
            ? (failure.retryAfterMs ?? 0)
            : 0;
        const delayMs = Math.max(jitterMs, retryAfterMs);

        // Do not retry before Retry-After or schedule beyond the total budget.
        ensureActive();
        if (delayMs >= deadline - performance.now()) throw failure;

        this.logger.warn({
          event: 'user_service_retry',
          attempt,
          maxAttempts: policy.maxAttempts,
          delayMs,
          errorType: failure instanceof Error ? failure.name : 'UnknownError',
          status:
            failure instanceof UpstreamHttpError ? failure.status : undefined,
        });

        try {
          await sleep(delayMs, undefined, { signal: runSignal });
        } catch (error) {
          runSignal.throwIfAborted();
          throw error;
        }
      }
    } finally {
      clearTimeout(totalTimer);
    }
  }

  private async runWithSignal<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    signal.throwIfAborted();
    let onAbort: () => void = () => undefined;
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
    });

    try {
      return await Promise.race([
        Promise.resolve().then(() => {
          signal.throwIfAborted();
          return operation(signal);
        }),
        aborted,
      ]);
    } finally {
      signal.removeEventListener('abort', onAbort);
    }
  }

  private isRetryable(error: unknown): boolean {
    if (error instanceof UpstreamHttpError) {
      return RETRYABLE_HTTP_STATUSES.has(error.status);
    }
    if (error instanceof RetryTimeoutError) return error.scope === 'attempt';

    const codeOf = (value: unknown): string | undefined => {
      if (
        typeof value === 'object' &&
        value !== null &&
        'code' in value &&
        typeof value.code === 'string'
      ) {
        return value.code;
      }
      return undefined;
    };
    const cause = error instanceof Error ? error.cause : undefined;
    const code = codeOf(error) ?? codeOf(cause);
    return code !== undefined && TRANSIENT_NETWORK_CODES.has(code);
  }

  private parseRetryAfter(value: string | null): number | undefined {
    if (value === null) return undefined;
    const header = value.trim();
    if (/^\d+$/.test(header)) {
      return Math.min(Number(header) * 1_000, Number.MAX_SAFE_INTEGER);
    }
    // Avoid treating malformed delay-seconds (e.g. -1 or 1.5) as dates.
    if (!/^[A-Za-z]/.test(header)) return undefined;
    const timestamp = Date.parse(header);
    return Number.isNaN(timestamp)
      ? undefined
      : Math.max(0, timestamp - Date.now());
  }

  private validatePolicy(policy: Required<Omit<RetryOptions, 'signal'>>): void {
    for (const [name, value] of Object.entries(policy)) {
      const minimum = name === 'baseDelayMs' || name === 'maxDelayMs' ? 0 : 1;
      const maximum =
        name === 'maxAttempts' ? Number.MAX_SAFE_INTEGER : MAX_TIMER_DELAY_MS;
      if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
        throw new RangeError(
          `${name} must be an integer between ${minimum} and ${maximum}`,
        );
      }
    }
    if (policy.baseDelayMs > policy.maxDelayMs) {
      throw new RangeError('baseDelayMs must not exceed maxDelayMs');
    }
  }

  private isUserList(value: unknown): value is Users[] {
    return (
      Array.isArray(value) &&
      value.every(
        (user: unknown) =>
          typeof user === 'object' &&
          user !== null &&
          'id' in user &&
          typeof user.id === 'number' &&
          Number.isFinite(user.id) &&
          'username' in user &&
          typeof user.username === 'string' &&
          'email' in user &&
          typeof user.email === 'string' &&
          'password' in user &&
          typeof user.password === 'string',
      )
    );
  }

  private retryFetch2<T>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 1000,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      console.log('Retrying fetch operation...');
      const attempt = async (n: number) => {
        try {
          console.log('in try');
          const result = await fn();
          resolve(result);
        } catch (error) {
          if (n <= 1) {
            reject(error);
          } else {
            console.warn(
              `Retrying... Attempts left: ${n - 1}. Error: ${String(error)}`,
            );
            setTimeout(() => attempt(n - 1), delay);
          }
        }
      };
      void attempt(retries);
    });
  }
}
