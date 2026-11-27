import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Users } from '../ext-test/user.interface.js';
import type { CircuitStatus } from './circuit-breaker.type.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { countedStatuses } from './circuit-breaker.utils.js';

@Injectable()
export class CircuitBreakerServiceDeprecated {
  private circuitStatus: CircuitStatus = 'Closed';
  private failureCount: number = 0;
  private readonly failureThreshold = 5;
  private simulateFailure = true;
  private openAt: number | null = null;
  private readonly openDurationMS = 10_000;
  private halfOpenResourceInFlight = false;
  private readonly requestTimeoutMS = 5_000;

  setSimulatedFailure(enabled: boolean): void {
    this.simulateFailure = enabled;
  }
  private closeCircuit(): void {
    this.circuitStatus = 'Closed';
    this.failureCount = 0;
    this.openAt = null;
  }

  private openCircuit(): void {
    this.circuitStatus = 'Open';
    this.openAt = performance.now();
  }
  private acquirePermission(): {
    isProbe: boolean;
  } {
    if (this.circuitStatus == 'Open') {
      if (
        this.openAt === null ||
        performance.now() - this.openAt < this.openDurationMS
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

    return { isProbe };
  }

  private recordSuccess(isProbe: boolean): void {
    if (isProbe) {
      this.closeCircuit();
    } else {
      this.failureCount = 0;
    }
  }
  async getUsers() {
    console.log('circuitStatus', this.circuitStatus, this.failureCount);
    const { isProbe } = this.acquirePermission();
    try {
      const users = await this.retryFetch<Users[]>(
        () => this.getUsersList(),
        1,
      );
      this.recordSuccess(isProbe);
      return users;
    } catch (error) {
      console.log('error');
      if (isProbe) {
        this.openCircuit();
      } else if (
        this.circuitStatus === 'Closed' &&
        error instanceof UpstreamHttpError &&
        countedStatuses.includes(error.status)
      ) {
        this.failureCount += 1;
        if (this.failureCount >= this.failureThreshold) {
          this.openCircuit();
        }
      }

      throw error;
    } finally {
      if (isProbe) {
        this.halfOpenResourceInFlight = false;
      }
    }
  }

  private async getUsersList(): Promise<Users[]> {
    const controller = new AbortController();
    const timeoutError = new DOMException('Request timed out', 'AbortError');

    const timeoutId = setTimeout(() => {
      controller.abort(timeoutError);
    }, this.requestTimeoutMS);

    try {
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
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private retryFetch<T>(
    fn: () => Promise<T>,
    maxAttempt: number = 6,
    delay: number = 1000,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const attempt = async (counter: number) => {
        try {
          console.log('attempt');
          const res = await fn();
          resolve(res);
        } catch (error) {
          if (counter <= 1) {
            reject(error);
          } else {
            setTimeout(() => {
              attempt(counter - 1);
            }, delay);
          }
        }
      };
      attempt(maxAttempt);
    });
  }
}
