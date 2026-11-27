import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Users } from '../ext-test/user.interface.js';
import { UpstreamHttpError } from './upstream-http-error.js';
import { CircuitStatus } from './circuit-breaker.type.js';
import { countedStatuses } from './circuit-breaker.utils.js';

@Injectable()
export class CircuitBreakerService {
  private simulateFailure: boolean = true;
  private failureCount: number = 0;
  private failureThroshould = 5;
  private circuitStatus: CircuitStatus = 'Closed';
  private countedStatuses = [408, 429, 500, 501, 502, 503];
  private openAt: number | null = null;
  private openDurationMs = 5000;

  setSimulatedFailure(enabled: boolean) {
    this.simulateFailure = enabled;
  }
  private openCircuit() {
    this.circuitStatus = 'Open';
    this.openAt = performance.now();
  }
  async getUsers() {
    try {
      if (this.circuitStatus === 'Open') {
        if (
          this.openAt === null ||
          performance.now() - this.openAt < this.openDurationMs
        )
          throw new ServiceUnavailableException(
            'Circuit breaker service is open',
          );
      }
      this.circuitStatus = 'HalfOpen';
      const users = await this.retryFetch(() => this.getUsersList(), 1);
      this.failureCount = 0;
      return users;
    } catch (error) {
      if (
        error instanceof UpstreamHttpError &&
        countedStatuses.includes(error.status)
      ) {
        this.failureCount += 1;
        if (this.failureCount >= this.failureThroshould) {
          this.openCircuit();
        }
      }
      throw error;
    }
  }
  private async getUsersList(): Promise<Users[]> {
    try {
      console.log('get user list');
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
      console.log('in error list');
      throw error;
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
