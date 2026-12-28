import { describe, expect, it, vi } from 'vitest';
import { FallbackFailedError } from './fallback.error.js';
import { Fallback } from './fallback.js';

describe('Fallback', () => {
  const primaryError = new Error('Primary failed');

  it('runs fallback only for eligible failures and passes the original error', async () => {
    const fallback = new Fallback({
      shouldFallback: (error) => error === primaryError,
    });
    const recover = vi.fn(() => 42);

    await expect(fallback.execute(() => 10, recover)).resolves.toBe(10);
    expect(recover).not.toHaveBeenCalled();

    await expect(
      fallback.execute(() => Promise.reject(primaryError), recover),
    ).resolves.toBe(42);
    expect(recover).toHaveBeenCalledExactlyOnceWith(primaryError);

    const unhandled = new Error('Other failure');
    await expect(
      fallback.execute(() => Promise.reject(unhandled), recover),
    ).rejects.toBe(unhandled);
    expect(recover).toHaveBeenCalledTimes(1);
  });

  it('retains both errors when recovery fails too', async () => {
    const recoveryError = new Error('Recovery failed');
    const fallback = new Fallback({ shouldFallback: () => true });
    const result = fallback.execute(
      () => Promise.reject(primaryError),
      () => Promise.reject(recoveryError),
    );

    await expect(result).rejects.toBeInstanceOf(FallbackFailedError);
    await expect(result).rejects.toMatchObject({
      cause: primaryError,
      primaryError,
      fallbackError: recoveryError,
      errors: [primaryError, recoveryError],
    });
  });
});
