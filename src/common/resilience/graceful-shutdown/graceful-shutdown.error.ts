import type { ShutdownStatus } from './graceful-shutdown.type.js';

export class GracefulShutdownRejectedError extends Error {
  constructor(readonly status: ShutdownStatus) {
    super(`Shutdown is in progress or complete (${status})`);
    this.name = 'GracefulShutdownRejectedError';
  }
}

export class GracefulShutdownTimeoutError extends Error {
  constructor(
    readonly timeoutMs: number,
    readonly activeCount: number,
    options?: ErrorOptions,
  ) {
    super(
      `Shutdown could not drain ${activeCount} operations within ${timeoutMs} ms`,
      options,
    );
    this.name = 'GracefulShutdownTimeoutError';
  }
}
