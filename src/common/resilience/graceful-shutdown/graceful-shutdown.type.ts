export type ShutdownStatus = 'Running' | 'Draining' | 'Closed';

export type ShutdownOperation<T> = (signal: AbortSignal) => T | PromiseLike<T>;

export interface GracefulShutdownOptions {
  readonly drainTimeoutMs?: number;
  readonly cleanupTimeoutMs?: number;
  readonly cleanup?: ShutdownOperation<void>;
}

export interface ShutdownSnapshot {
  readonly status: ShutdownStatus;
  readonly activeCount: number;
}
