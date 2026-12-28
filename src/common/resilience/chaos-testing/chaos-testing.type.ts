export type ChaosFault =
  | { readonly type: 'latency'; readonly delayMs: number }
  | {
      readonly type: 'failure';
      readonly createError?: (scope: string) => Error;
    };

export interface ChaosRule {
  readonly scope: string;
  readonly probability: number;
  readonly fault: ChaosFault;
}

export interface ChaosTestingOptions {
  /** Fault injection must be enabled explicitly. */
  readonly enabled?: boolean;
  readonly rules?: readonly ChaosRule[];
  /** Optional deterministic source that returns a number in [0, 1). */
  readonly random?: () => number;
}

export type ChaosOperation<T> = (signal?: AbortSignal) => T | PromiseLike<T>;
