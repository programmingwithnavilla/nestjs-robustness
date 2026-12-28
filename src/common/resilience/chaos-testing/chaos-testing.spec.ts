import { describe, expect, it, vi } from 'vitest';
import { ChaosInjectedError } from './chaos-testing.error.js';
import { ChaosTesting } from './chaos-testing.js';
import type { ChaosRule } from './chaos-testing.type.js';

describe('ChaosTesting', () => {
  const rule: ChaosRule = {
    scope: 'upstream',
    probability: 0.5,
    fault: { type: 'failure' },
  };

  it('requires explicit enablement and matches only the configured scope', async () => {
    const random = vi.fn(() => 0);
    const disabled = new ChaosTesting({ rules: [rule], random });
    const enabled = new ChaosTesting({ enabled: true, rules: [rule], random });
    const operation = vi.fn(() => 42);

    await expect(disabled.execute('upstream', operation)).resolves.toBe(42);
    await expect(enabled.execute('other', operation)).resolves.toBe(42);
    expect(random).not.toHaveBeenCalled();
    await expect(enabled.execute('upstream', operation)).rejects.toBeInstanceOf(
      ChaosInjectedError,
    );
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('injects faults according to the supplied deterministic random source', async () => {
    const random = vi
      .fn<() => number>()
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.49);
    const chaos = new ChaosTesting({ enabled: true, rules: [rule], random });
    const operation = vi.fn(() => 42);
    await expect(chaos.execute('upstream', operation)).resolves.toBe(42);
    await expect(chaos.execute('upstream', operation)).rejects.toBeInstanceOf(
      ChaosInjectedError,
    );
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('cancels injected latency before invoking the operation', async () => {
    const chaos = new ChaosTesting({
      enabled: true,
      rules: [
        {
          scope: 'upstream',
          probability: 1,
          fault: { type: 'latency', delayMs: 1_000 },
        },
      ],
    });
    const controller = new AbortController();
    const reason = new Error('cancelled');
    const operation = vi.fn();
    const pending = chaos.execute('upstream', operation, controller.signal);
    controller.abort(reason);
    await expect(pending).rejects.toBe(reason);
    expect(operation).not.toHaveBeenCalled();
  });

  it('rejects unknown fault types at configuration time', () => {
    const invalid = {
      ...rule,
      fault: { type: 'unsupported' },
    } as unknown as ChaosRule;

    expect(() => new ChaosTesting({ rules: [invalid] })).toThrow(TypeError);
  });
});
