import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Users } from '../ext-test/user.interface.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { CircuitStatus } from './circuit-breaker.type.js';
// import { countedStatuses } from './circuit-breaker.utils.js';

@Injectable()
export class CircuitBreakerServiceSecond {
  private simulateFailure: boolean = true;
  private failureCount: number = 0;
  private failureThroshould = 5;
  private circuitStatus: CircuitStatus = 'Closed';
  private countedStatuses = [408, 429, 500, 501, 502, 503, 504];
  private openAt: number | null = null;
  private openDurationMs = 5000;
  private generation = 0;
  private halfOpenResourceInFlight = false;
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
  private openCircuit() {
    this.generation++;
    this.circuitStatus = 'Open';
    this.openAt = performance.now();
  }
  private closeCircuit() {
    this.generation++;
    this.circuitStatus = 'Closed';
    this.openAt = null;
    this.failureCount = 0;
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
  private acquirePermission(): {
    isProbe: boolean;
    generation: number;
  } {
    if (this.circuitStatus == 'Open') {
      if (
        this.openAt === null ||
        performance.now() - this.openAt < this.openDurationMs
      ) {
        throw new ServiceUnavailableException('Circuit is Open');
      }
      this.circuitStatus = 'HalfOpen';
    }

    const isProbe = this.circuitStatus === 'HalfOpen';

    if (isProbe) {
      if (this.halfOpenResourceInFlight) {
        throw new ServiceUnavailableException(
          'A recovery probe is already running',
        );
      }
      this.halfOpenResourceInFlight = true;
    }

    return { isProbe, generation: this.generation };
  }

  private recordSuccess(isProbe: boolean, generation: number): void {
    if (generation !== this.generation) {
      return;
    }
    if (isProbe) {
      this.closeCircuit();
    } else if (this.circuitStatus === 'Closed') {
      this.failureCount = 0;
    }
  }
  async getUsers() {
    const { isProbe, generation } = this.acquirePermission();
    try {
      const users = await this.retryFetch(() => this.getUsersList(), 1);
      this.recordSuccess(isProbe, generation);
      return users;
    } catch (error) {
      if (generation !== this.generation) {
        throw error;
      }
      if (isProbe) {
        this.openCircuit();
      } else if (
        this.circuitStatus === 'Closed' &&
        this.shouldCountFailure(error)
      ) {
        this.failureCount += 1;
        if (this.failureCount >= this.failureThroshould) {
          this.openCircuit();
        }
      }
      throw error;
    } finally {
      if (isProbe) this.halfOpenResourceInFlight = false;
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

  retryFetch<T>(
    fn: () => Promise<T>,
    maxAttempt: number = 3,
    delay: number = 3000,
  ) {
    return new Promise((resolve, reject) => {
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
      attempt(maxAttempt);
    });
  }
}
