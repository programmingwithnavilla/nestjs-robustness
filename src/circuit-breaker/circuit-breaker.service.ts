import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { CircuitBreaker } from '../common/resilience/circuit-breaker/circuit-breaker.js';
import { CircuitBreakerRejectedError } from '../common/resilience/circuit-breaker/circuit-breaker.error.js';
import type { Users } from '../ext-test/user.interface.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { Bulkhead } from '../common/resilience/bulkhead/bulkhead.js';
import { BulkheadRejectedError } from '../common/resilience/bulkhead/bulkhead.error.js';
import { setTimeout as sleep } from 'node:timers/promises';

@Injectable()
export class CircuitBreakerService {
  private readonly bulkhead = new Bulkhead(2);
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
  async getUsers(): Promise<Users[]> {
    try {
      // return await this.circuitBreaker.execute(() =>
      //   this.retryFetch(() => this.getUsersList(), 1),
      // );

      return await this.bulkhead.execute(() =>
        this.circuitBreaker.execute(() =>
          this.retryFetch(() => this.getUsersList(), 1),
        ),
      );
    } catch (error) {
      // if (error instanceof CircuitBreakerRejectedError) {
      //   throw new ServiceUnavailableException(error.message);
      // }
      if (
        error instanceof BulkheadRejectedError ||
        error instanceof CircuitBreakerRejectedError
      ) {
        throw new ServiceUnavailableException(error);
      }
      throw error;
    }
  }
  private async getUsersList(): Promise<Users[]> {
    const controller = new AbortController();
    const timeoutError = new DOMException(
      'Upstream Request timed out',
      'TimeoutError',
    );

    const timeoutId = setTimeout(() => {
      controller.abort(timeoutError);
    }, this.requestTimeoutMS);

    try {
      console.log('get user list');
      const res = this.simulateFailure
        ? new Response(null, {
            status: 408,
            statusText: 'Request Timeout',
          })
        : await fetch('https://fakestoreapi.com/users', {
            signal: controller.signal,
          });
      if (!res.ok) {
        throw new UpstreamHttpError(res.status);
      }
      const response = await res.json();
      console.log('response');
      return response;
    } catch (error) {
      if (controller.signal.aborted) {
        throw controller.signal.reason;
      }
      console.log('in error list');
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async bulkheadDemo(): Promise<{ message: string }> {
    try {
      return await this.bulkhead.execute(async () => {
        await sleep(5000);
        return { message: 'Operation completed' };
      });
    } catch (error) {
      if (error instanceof BulkheadRejectedError) {
        throw new BulkheadRejectedError();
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
