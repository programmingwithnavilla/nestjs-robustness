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

  setSimulatedFailure(enabled: boolean): void {
    this.simulateFailure = enabled;
  }
  private openCircuit(): void {
    this.circuitStatus = 'Open';
    this.openAt = performance.now();
  }
  async getUsers() {
    try {
      console.log('circuitStatus', this.circuitStatus, this.failureCount);
      if (this.circuitStatus == 'Open') {
        if (
          this.openAt === null ||
          performance.now() - this.openAt < this.openDurationMS
        ) {
          console.log('in error open');
          throw new ServiceUnavailableException(
            'Circuit breaker service is open',
          );
        }
      }
      this.circuitStatus = 'HalfOpen';
      const users = await this.retryFetch<Users[]>(
        () => this.getUsersList(),
        1,
      );
      this.failureCount = 0;
      return users;
    } catch (error) {
      console.log('error');
      if (
        error instanceof UpstreamHttpError &&
        countedStatuses.includes(error.status)
      ) {
        console.log('error in catcch');
        this.failureCount += 1;
        console.log('this.failureCount', this.failureCount);
        if (this.failureCount >= this.failureThreshold) {
          this.openCircuit();
        }
      }
      throw error;
    }
  }

  private async getUsersList(): Promise<Users[]> {
    try {
      const res = this.simulateFailure
        ? new Response(null, {
            status: 408,
            statusText: 'Request Timeout',
          })
        : await fetch('https://fakestoreapi.com/users');
      if (!res.ok) {
        throw new UpstreamHttpError(res.status);
      }
      const response = await res.json();
      console.log('response');
      return response;
    } catch (error) {
      throw error;
    }
  }

  private retryFetch<T>(
    fn: () => Promise<T>,
    maxAttempt: number = 6,
    delay: number = 1000,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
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
