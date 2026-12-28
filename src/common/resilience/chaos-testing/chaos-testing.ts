import { setTimeout as sleep } from 'node:timers/promises';
import { ChaosInjectedError } from './chaos-testing.error.js';
import type {
  ChaosOperation,
  ChaosRule,
  ChaosTestingOptions,
} from './chaos-testing.type.js';

const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

export class ChaosTesting {
  private readonly enabled: boolean;
  private readonly rules = new Map<string, ChaosRule>();
  private readonly random: () => number;

  constructor(options: ChaosTestingOptions = {}) {
    this.enabled = options.enabled === true;
    this.random = options.random ?? Math.random;

    for (const rule of options.rules ?? []) {
      if (rule.scope.trim().length === 0 || this.rules.has(rule.scope)) {
        throw new TypeError('Chaos rule scopes must be non-empty and unique');
      }
      if (
        !Number.isFinite(rule.probability) ||
        rule.probability < 0 ||
        rule.probability > 1
      ) {
        throw new RangeError('Chaos probability must be between 0 and 1');
      }
      if (rule.fault.type !== 'latency' && rule.fault.type !== 'failure') {
        throw new TypeError('Unknown chaos fault type');
      }
      if (
        rule.fault.type === 'latency' &&
        (!Number.isInteger(rule.fault.delayMs) ||
          rule.fault.delayMs < 1 ||
          rule.fault.delayMs > MAX_TIMER_DELAY_MS)
      ) {
        throw new RangeError(
          'Chaos latency must be between 1 and 2147483647 ms',
        );
      }
      this.rules.set(rule.scope, { ...rule, fault: { ...rule.fault } });
    }
  }

  async execute<T>(
    scope: string,
    operation: ChaosOperation<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    signal?.throwIfAborted();

    const rule = this.enabled ? this.rules.get(scope) : undefined;
    if (rule && this.shouldInject(rule.probability)) {
      if (rule.fault.type === 'failure') {
        throw rule.fault.createError?.(scope) ?? new ChaosInjectedError(scope);
      }

      try {
        await sleep(rule.fault.delayMs, undefined, { signal });
      } catch (error) {
        signal?.throwIfAborted();
        throw error;
      }
    }

    signal?.throwIfAborted();
    const result = await operation(signal);
    signal?.throwIfAborted();
    return result;
  }

  private shouldInject(probability: number): boolean {
    if (probability === 0 || probability === 1) {
      return probability === 1;
    }

    const value = this.random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Chaos random source must return a value in [0, 1)');
    }
    return value < probability;
  }
}
