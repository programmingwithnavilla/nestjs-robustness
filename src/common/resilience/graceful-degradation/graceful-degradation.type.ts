export interface DegradationTier<T> {
  readonly name: string;
  readonly operation: (signal?: AbortSignal) => T | PromiseLike<T>;
  readonly isAvailable?: () => boolean;
}

export interface DegradationContext {
  readonly tier: string;
  readonly tierIndex: number;
}

export interface GracefulDegradationOptions {
  readonly shouldDegrade: (
    error: unknown,
    context: DegradationContext,
  ) => boolean;
}

export type DegradationAttempt =
  | { readonly tier: string; readonly outcome: 'unavailable' }
  | {
      readonly tier: string;
      readonly outcome: 'failed';
      readonly error: unknown;
    };

export interface DegradationResult<T> {
  readonly value: T;
  readonly tier: string;
  readonly degraded: boolean;
  readonly previousAttempts: readonly DegradationAttempt[];
}
