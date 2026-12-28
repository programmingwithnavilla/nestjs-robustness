import type {
  ExponentialBackoffOptions,
  JitterStrategy,
} from './exponential-backoff.type.js';

const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

export class ExponentialBackoff {
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly jitter: JitterStrategy;
  private readonly random: () => number;

  constructor(options: ExponentialBackoffOptions = {}) {
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.maxDelayMs = options.maxDelayMs ?? 1_000;
    this.jitter = options.jitter ?? 'full';
    this.random = options.random ?? Math.random;

    for (const delay of [this.baseDelayMs, this.maxDelayMs]) {
      if (
        !Number.isSafeInteger(delay) ||
        delay < 0 ||
        delay > MAX_TIMER_DELAY_MS
      ) {
        throw new RangeError(
          'Backoff delays must be integers between 0 and 2147483647',
        );
      }
    }

    if (this.baseDelayMs > this.maxDelayMs) {
      throw new RangeError('baseDelayMs must not exceed maxDelayMs');
    }
    if (!['none', 'full', 'equal'].includes(this.jitter)) {
      throw new RangeError('Unsupported jitter strategy');
    }
  }

  /** The first retry uses attempt 1. */
  delayFor(attempt: number): number {
    if (!Number.isSafeInteger(attempt) || attempt < 1) {
      throw new RangeError('attempt must be a positive safe integer');
    }

    const cap = Math.min(
      this.maxDelayMs,
      this.baseDelayMs * 2 ** Math.min(attempt - 1, 31),
    );
    if (this.jitter === 'none' || cap === 0) {
      return cap;
    }

    const random = this.random();
    if (!Number.isFinite(random) || random < 0 || random >= 1) {
      throw new RangeError('random must return a number in [0, 1)');
    }

    const minimum = this.jitter === 'equal' ? Math.ceil(cap / 2) : 0;
    return Math.min(cap, minimum + Math.floor(random * (cap - minimum + 1)));
  }
}
