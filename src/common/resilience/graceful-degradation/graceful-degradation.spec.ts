import { describe, expect, it, vi } from 'vitest';
import { GracefulDegradationExhaustedError } from './graceful-degradation.error.js';
import { GracefulDegradation } from './graceful-degradation.js';

describe('GracefulDegradation', () => {
  const policy = new GracefulDegradation({
    shouldDegrade: (error) => error instanceof Error,
  });

  it('uses the full tier when available', async () => {
    const reduced = vi.fn(() => 2);
    await expect(
      policy.execute([
        { name: 'full', operation: () => 1 },
        { name: 'reduced', operation: reduced },
      ]),
    ).resolves.toEqual({
      value: 1,
      tier: 'full',
      degraded: false,
      previousAttempts: [],
    });
    expect(reduced).not.toHaveBeenCalled();
  });

  it('skips unavailable tiers and reports failed tiers before a successful lower tier', async () => {
    const error = new Error('upstream');
    const full = vi.fn(() => 'full');
    await expect(
      policy.execute([
        { name: 'full', operation: full, isAvailable: () => false },
        {
          name: 'reduced',
          operation: () => {
            throw error;
          },
        },
        { name: 'minimal', operation: () => 'minimal' },
      ]),
    ).resolves.toEqual({
      value: 'minimal',
      tier: 'minimal',
      degraded: true,
      previousAttempts: [
        { tier: 'full', outcome: 'unavailable' },
        { tier: 'reduced', outcome: 'failed', error },
      ],
    });
    expect(full).not.toHaveBeenCalled();
  });

  it('preserves all eligible failures and never degrades an excluded error or cancellation', async () => {
    const error = new Error('upstream');
    const last = vi.fn(() => {
      throw error;
    });
    const blocked = new GracefulDegradation({ shouldDegrade: () => false });
    const controller = new AbortController();
    const cancelled = new Error('cancelled');

    await expect(
      policy.execute([
        { name: 'full', operation: last },
        { name: 'minimal', operation: last },
      ]),
    ).rejects.toMatchObject({
      name: GracefulDegradationExhaustedError.name,
      errors: [error, error],
    });
    last.mockClear();

    await expect(
      blocked.execute([
        {
          name: 'full',
          operation: () => {
            throw error;
          },
        },
        { name: 'minimal', operation: last },
      ]),
    ).rejects.toBe(error);
    await expect(
      policy.execute(
        [
          {
            name: 'full',
            operation: () => {
              controller.abort(cancelled);
              throw error;
            },
          },
          { name: 'minimal', operation: last },
        ],
        controller.signal,
      ),
    ).rejects.toBe(cancelled);
    expect(last).not.toHaveBeenCalled();
  });
});
