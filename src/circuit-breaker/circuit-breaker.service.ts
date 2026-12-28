import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CircuitBreaker } from '../common/resilience/circuit-breaker/circuit-breaker.js';
import { CircuitBreakerRejectedError } from '../common/resilience/circuit-breaker/circuit-breaker.error.js';
import type { Users } from '../common/types/user.interface.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { Bulkhead } from '../common/resilience/bulkhead/bulkhead.js';
import {
  BulkheadRejectedError,
  BulkheadQueueTimeoutError,
} from '../common/resilience/bulkhead/bulkhead.error.js';
import { setTimeout as sleep } from 'node:timers/promises';
import type { BulkheadObserver } from '../common/resilience/bulkhead/bulkhead.type.js';
import { withTimeout } from '../common/resilience/timeout/timeout.js';
import { TimeoutError } from '../common/resilience/timeout/timeout.error.js';

@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger(CircuitBreakerService.name);
  private readonly bulkhead = new Bulkhead(2, 2);
  private readonly circuitBreaker = new CircuitBreaker({
    failureThreshold: 5,
    openDurationMs: 5000,
    shouldCountFailure: (error) => this.shouldCountFailure(error),
  });
  private readonly demoCircuitBreaker = new CircuitBreaker({
    failureThreshold: 3,
    openDurationMs: 2_000,
    shouldCountFailure: (error) => error instanceof UpstreamHttpError,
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

  getDemoCircuitStatus() {
    return this.demoCircuitBreaker.getSnapshot();
  }

  async executeDemo(fail: boolean) {
    try {
      const value = await this.demoCircuitBreaker.execute(async () => {
        if (fail) {
          throw new UpstreamHttpError(503);
        }
        return 'Demo operation succeeded';
      });
      return { value, circuit: this.getDemoCircuitStatus() };
    } catch (error) {
      const circuit = this.getDemoCircuitStatus();
      if (error instanceof CircuitBreakerRejectedError) {
        throw new ServiceUnavailableException(
          { message: error.message, circuit },
          { cause: error },
        );
      }
      if (error instanceof UpstreamHttpError) {
        throw new BadGatewayException(
          { message: error.message, circuit },
          { cause: error },
        );
      }
      throw error;
    }
  }

  private shouldCountFailure(error: unknown): boolean {
    if (error instanceof UpstreamHttpError) {
      return this.countedStatuses.includes(error.status);
    }

    if (
      error instanceof TimeoutError ||
      (error instanceof DOMException && error.name === 'TimeoutError')
    ) {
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
            this.getUsersList(referenceId, signal),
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
    try {
      return await withTimeout<Users[]>(
        async (requestSignal) => {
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
          const response: Users[] = await res.json();
          this.logger.log(`[${referenceId}] upstream response received`);
          return response;
        },
        { timeoutMs: this.requestTimeoutMS, signal },
      );
    } catch (error) {
      this.logger.warn(
        `[${referenceId}] upstream failed: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
      throw error;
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
}
