import { GracefulDegradationExhaustedError } from './graceful-degradation.error.js';
import type {
  DegradationAttempt,
  DegradationResult,
  DegradationTier,
  GracefulDegradationOptions,
} from './graceful-degradation.type.js';

export class GracefulDegradation {
  constructor(private readonly options: GracefulDegradationOptions) {}

  // Tiers are ordered from full functionality to the lowest acceptable service.
  async execute<T>(
    tiers: readonly DegradationTier<T>[],
    signal?: AbortSignal,
  ): Promise<DegradationResult<T>> {
    this.validateTiers(tiers);
    const attempts: DegradationAttempt[] = [];

    for (const [index, tier] of tiers.entries()) {
      signal?.throwIfAborted();
      if (tier.isAvailable?.() === false) {
        attempts.push({ tier: tier.name, outcome: 'unavailable' });
        continue;
      }

      try {
        signal?.throwIfAborted();
        const value = await tier.operation(signal);
        signal?.throwIfAborted();
        return {
          value,
          tier: tier.name,
          degraded: index > 0,
          previousAttempts: attempts,
        };
      } catch (error) {
        signal?.throwIfAborted();
        if (
          !this.options.shouldDegrade(error, {
            tier: tier.name,
            tierIndex: index,
          })
        ) {
          throw error;
        }
        attempts.push({ tier: tier.name, outcome: 'failed', error });
      }
    }

    signal?.throwIfAborted();
    throw new GracefulDegradationExhaustedError(attempts);
  }

  private validateTiers<T>(tiers: readonly DegradationTier<T>[]): void {
    if (tiers.length === 0) {
      throw new RangeError('At least one degradation tier is required');
    }
    const names = new Set<string>();
    for (const tier of tiers) {
      if (tier.name.trim().length === 0 || names.has(tier.name)) {
        throw new TypeError(
          'Degradation tier names must be non-empty and unique',
        );
      }
      names.add(tier.name);
    }
  }
}
