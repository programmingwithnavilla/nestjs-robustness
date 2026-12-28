import { CircuitBreakerRejectedError } from './circuit-breaker.error.js';
import type {
  CircuitBreakerOptions,
  CircuitBreakerSnapshot,
  CircuitStatus,
} from './circuit-breaker.type.js';

export class CircuitBreaker {
  private failureCount = 0;
  private circuitStatus: CircuitStatus = 'Closed';
  private openAt: number | null = null;
  private generation = 0;
  private halfOpenResourceInFlight = false;
  private readonly failureThreshold: number;
  private readonly openDurationMs: number;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.openDurationMs = options.openDurationMs ?? 5000;

    if (
      !Number.isSafeInteger(this.failureThreshold) ||
      this.failureThreshold < 1
    ) {
      throw new RangeError('failureThreshold must be a positive safe integer');
    }
    if (!Number.isSafeInteger(this.openDurationMs) || this.openDurationMs < 0) {
      throw new RangeError(
        'openDurationMs must be a non-negative safe integer',
      );
    }
    if (typeof options.shouldCountFailure !== 'function') {
      throw new TypeError('shouldCountFailure must be a function');
    }
  }

  getSnapshot(): CircuitBreakerSnapshot {
    return {
      status: this.circuitStatus,
      failureCount: this.failureCount,
      retryAfterMs:
        this.openAt === null
          ? 0
          : Math.max(
              0,
              Math.ceil(
                this.openDurationMs - (performance.now() - this.openAt),
              ),
            ),
      probeInFlight: this.halfOpenResourceInFlight,
    };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const { isProbe, generation } = this.acquirePermission();

    try {
      const result = await operation();
      this.recordSuccess(isProbe, generation);
      return result;
    } catch (error) {
      if (generation !== this.generation) {
        throw error;
      }

      if (isProbe) {
        this.openCircuit();
      } else if (
        this.circuitStatus === 'Closed' &&
        this.options.shouldCountFailure(error)
      ) {
        this.failureCount += 1;
        if (this.failureCount >= this.failureThreshold) {
          this.openCircuit();
        }
      }

      throw error;
    } finally {
      if (isProbe) this.halfOpenResourceInFlight = false;
    }
  }

  private openCircuit(): void {
    this.generation++;
    this.circuitStatus = 'Open';
    this.openAt = performance.now();
  }

  private closeCircuit(): void {
    this.generation++;
    this.circuitStatus = 'Closed';
    this.openAt = null;
    this.failureCount = 0;
  }

  private acquirePermission(): {
    isProbe: boolean;
    generation: number;
  } {
    if (this.circuitStatus === 'Open') {
      if (
        this.openAt === null ||
        performance.now() - this.openAt < this.openDurationMs
      ) {
        throw new CircuitBreakerRejectedError('Circuit is Open');
      }

      this.circuitStatus = 'HalfOpen';
    }

    const isProbe = this.circuitStatus === 'HalfOpen';

    if (isProbe) {
      if (this.halfOpenResourceInFlight) {
        throw new CircuitBreakerRejectedError(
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
}
