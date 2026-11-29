import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CircuitBreaker } from '../common/resilience/circuit-breaker/circuit-breaker.js';
import { CircuitBreakerRejectedError } from '../common/resilience/circuit-breaker/circuit-breaker.error.js';
import type { Users } from '../ext-test/user.interface.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { Bulkhead } from '../common/resilience/bulkhead/bulkhead.js';
import {
  BulkheadRejectedError,
  BulkheadQueueTimeoutError,
} from '../common/resilience/bulkhead/bulkhead.error.js';
import { setTimeout as sleep } from 'node:timers/promises';
import type { BulkheadObserver } from '../common/resilience/bulkhead/bulkhead.type.js';

@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger(CircuitBreakerService.name);
  private readonly bulkhead = new Bulkhead(2, 2);
  private readonly circuitBreaker = new CircuitBreaker({
    failureThreshold: 5,
    openDurationMs: 5000,
    shouldCountFailure: (error) => this.shouldCountFailure(error),
  });
  private simulateFailure: boolean = true;
  private countedStatuses = [408, 429, 500, 501, 502, 503, 504];
  private readonly requestTimeoutMS = 5000;
  private readonly networkFailureCodes = new Set([
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_BODY_TIMEOUT',
    'UND_ERR_SOCKET',
  ]);

  setSimulatedFailure(enabled: boolean) {
    this.simulateFailure = enabled;
  }

  private shouldCountFailure(error: unknown): boolean {
    if (error instanceof UpstreamHttpError) {
      return this.countedStatuses.includes(error.status);
    }

    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return true;
    }

    if (error instanceof TypeError) {
      const cause = error.cause;
      if (
        typeof cause === 'object' &&
        cause !== null &&
        'code' in cause &&
        typeof cause.code === 'string'
      ) {
        return this.networkFailureCodes.has(cause.code);
      }
    }

    return false;
  }
  async getUsers(
    referenceId: string = randomUUID(),
    signal?: AbortSignal,
  ): Promise<Users[]> {
    try {
      return await this.bulkhead.execute(
        () =>
          this.circuitBreaker.execute(() =>
            this.retryFetch(() => this.getUsersList(referenceId, signal), 1),
          ),
        this.createBulkheadLogger(referenceId),
        referenceId,
        signal,
      );
    } catch (error) {
      if (
        error instanceof BulkheadRejectedError ||
        error instanceof CircuitBreakerRejectedError ||
        error instanceof BulkheadQueueTimeoutError
      ) {
        throw new ServiceUnavailableException({
          statusCode: 503,
          message: error.message,
          referenceId,
        });
      }
      throw error;
    }
  }
  private createBulkheadLogger(referenceId: string): BulkheadObserver {
    const receivedAt = performance.now();

    return ({ event, activeCount, queueLength }) => {
      const elapsedMs = Math.round(performance.now() - receivedAt);
      this.logger.log(
        `[${referenceId}] ${event} active=${activeCount} queued=${queueLength} elapsedMs=${elapsedMs}`,
      );
    };
  }

  private async getUsersList(
    referenceId: string,
    signal?: AbortSignal,
  ): Promise<Users[]> {
    const controller = new AbortController();
    const requestSignal = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;
    const timeoutError = new DOMException(
      'Upstream Request timed out',
      'TimeoutError',
    );

    const timeoutId = setTimeout(() => {
      controller.abort(timeoutError);
    }, this.requestTimeoutMS);

    try {
      requestSignal.throwIfAborted();
      this.logger.log(`[${referenceId}] upstream request started`);
      const res = this.simulateFailure
        ? new Response(null, {
            status: 408,
            statusText: 'Request Timeout',
          })
        : await fetch('https://fakestoreapi.com/users', {
            signal: requestSignal,
          });
      if (!res.ok) {
        throw new UpstreamHttpError(res.status);
      }
      const response = await res.json();
      this.logger.log(`[${referenceId}] upstream response received`);
      return response;
    } catch (error) {
      this.logger.warn(
        `[${referenceId}] upstream failed: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      if (requestSignal.aborted) {
        throw requestSignal.reason;
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async bulkheadDemo(
    referenceId: string = randomUUID(),
    signal?: AbortSignal,
  ): Promise<{ referenceId: string; message: string }> {
    try {
      return await this.bulkhead.execute(
        async () => {
          try {
            await sleep(2000, undefined, { signal });
          } catch (error) {
            signal?.throwIfAborted();
            throw error;
          }
          return { referenceId, message: 'Operation completed' };
        },
        this.createBulkheadLogger(referenceId),
        referenceId,
        signal,
      );
    } catch (error) {
      if (
        error instanceof BulkheadRejectedError ||
        error instanceof BulkheadQueueTimeoutError
      ) {
        throw new ServiceUnavailableException({
          statusCode: 503,
          message: error.message,
          referenceId,
        });
      }
      throw error;
    }
  }
  retryFetch<T>(
    fn: () => Promise<T>,
    maxAttempt: number = 3,
    delay: number = 3000,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const attempt = async (countAttempt: number) => {
        try {
          const res = await fn();
          resolve(res);
        } catch (error) {
          if (countAttempt <= 1) {
            reject(error);
          } else {
            setTimeout(() => attempt(countAttempt - 1), delay);
          }
        }
      };
      void attempt(maxAttempt);
    });
  }
}
