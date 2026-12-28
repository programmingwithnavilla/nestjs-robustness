import { withTimeout } from '../timeout/timeout.js';
import { TimeoutError } from '../timeout/timeout.error.js';
import {
  GracefulShutdownRejectedError,
  GracefulShutdownTimeoutError,
} from './graceful-shutdown.error.js';
import type {
  GracefulShutdownOptions,
  ShutdownOperation,
  ShutdownSnapshot,
  ShutdownStatus,
} from './graceful-shutdown.type.js';

export class GracefulShutdown {
  private readonly controller = new AbortController();
  private readonly drainTimeoutMs: number;
  private readonly cleanupTimeoutMs: number;
  private readonly cleanup?: ShutdownOperation<void>;
  private status: ShutdownStatus = 'Running';
  private activeCount = 0;
  private shutdownPromise?: Promise<void>;
  private resolveDrained?: () => void;

  constructor(options: GracefulShutdownOptions = {}) {
    this.drainTimeoutMs = options.drainTimeoutMs ?? 30_000;
    this.cleanupTimeoutMs = options.cleanupTimeoutMs ?? 5_000;
    this.cleanup = options.cleanup;

    this.validateTimeout(this.drainTimeoutMs, 'drainTimeoutMs');
    this.validateTimeout(this.cleanupTimeoutMs, 'cleanupTimeoutMs');
  }

  get snapshot(): ShutdownSnapshot {
    return { status: this.status, activeCount: this.activeCount };
  }

  async execute<T>(operation: ShutdownOperation<T>): Promise<T> {
    if (this.status !== 'Running') {
      throw new GracefulShutdownRejectedError(this.status);
    }

    this.activeCount++;
    try {
      return await operation(this.controller.signal);
    } finally {
      this.activeCount--;
      if (this.activeCount === 0) {
        this.resolveDrained?.();
      }
    }
  }

  shutdown(): Promise<void> {
    if (this.shutdownPromise) {
      return this.shutdownPromise;
    }

    this.status = 'Draining';
    this.shutdownPromise = this.completeShutdown();
    return this.shutdownPromise;
  }

  private async completeShutdown(): Promise<void> {
    let drainFailure: GracefulShutdownTimeoutError | undefined;

    try {
      try {
        if (this.activeCount > 0) {
          await withTimeout((signal) => this.waitForDrain(signal), {
            timeoutMs: this.drainTimeoutMs,
          });
        }
      } catch (error) {
        if (!(error instanceof TimeoutError)) {
          throw error;
        }

        drainFailure = new GracefulShutdownTimeoutError(
          this.drainTimeoutMs,
          this.activeCount,
          { cause: error },
        );
        this.controller.abort(drainFailure);
      }

      // Cleanup gets its own deadline, including after a forced drain timeout.
      if (this.cleanup) {
        try {
          await withTimeout(this.cleanup, { timeoutMs: this.cleanupTimeoutMs });
        } catch (error) {
          if (drainFailure) {
            throw new AggregateError([drainFailure, error], 'Shutdown failed');
          }
          throw error;
        }
      }

      if (drainFailure) {
        throw drainFailure;
      }
    } finally {
      this.status = 'Closed';
    }
  }

  private waitForDrain(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (this.activeCount === 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve, reject) => {
      const cleanup = (): void => {
        this.resolveDrained = undefined;
        signal.removeEventListener('abort', onAbort);
      };

      const onAbort = (): void => {
        cleanup();
        reject(signal.reason);
      };

      this.resolveDrained = () => {
        cleanup();
        resolve();
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private validateTimeout(timeoutMs: number, name: string): void {
    if (
      !Number.isInteger(timeoutMs) ||
      timeoutMs < 1 ||
      timeoutMs > 2 ** 31 - 1
    ) {
      throw new RangeError(
        `${name} must be an integer between 1 and 2147483647`,
      );
    }
  }
}
