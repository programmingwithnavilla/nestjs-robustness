export type JitterStrategy = 'none' | 'full' | 'equal';

export interface ExponentialBackoffOptions {
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly jitter?: JitterStrategy;
  readonly random?: () => number;
}
