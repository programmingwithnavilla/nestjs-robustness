import { RetryTimeoutError } from './retry.error.js';
import { retry } from './retry.js';

describe('Retry', () => {
  it('retries classified errors with a bounded delay and succeeds', async () => {
    const failure = new Error('temporary');
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce('success');
    const onRetry = vi.fn();

    await expect(
      retry(operation, {
        shouldRetry: (error) => error === failure,
        baseDelayMs: 1,
        maxDelayMs: 1,
        jitter: 'none',
        onRetry,
      }),
    ).resolves.toBe('success');
    expect(onRetry).toHaveBeenCalledWith({
      attempt: 1,
      maxAttempts: 3,
      error: failure,
      delayMs: 1,
    });
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('does not retry unclassified failures', async () => {
    const failure = new Error('permanent');
    const operation = vi.fn(async () => {
      throw failure;
    });
    await expect(retry(operation, { shouldRetry: () => false })).rejects.toBe(
      failure,
    );
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('passes timeout cancellation to each operation and retries the attempt', async () => {
    let firstSignal: AbortSignal | undefined;
    const operation = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockImplementationOnce((signal) => {
        firstSignal = signal;
        return new Promise<never>(() => undefined);
      })
      .mockResolvedValueOnce('recovered');

    await expect(
      retry(operation, {
        shouldRetry: (error) =>
          error instanceof RetryTimeoutError && error.scope === 'attempt',
        attemptTimeoutMs: 20,
        totalTimeoutMs: 2_000,
        baseDelayMs: 0,
      }),
    ).resolves.toBe('recovered');
    expect(firstSignal?.reason).toMatchObject({ scope: 'attempt' });
  });

  it('stops an attempt at the total budget', async () => {
    const operation = vi.fn(() => new Promise<never>(() => undefined));
    await expect(
      retry(operation, {
        shouldRetry: () => true,
        attemptTimeoutMs: 1_000,
        totalTimeoutMs: 20,
      }),
    ).rejects.toMatchObject({ name: 'RetryTimeoutError', scope: 'total' });
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('does not retry when the required delay exceeds the remaining budget', async () => {
    const failure = new Error('retry later');
    const operation = vi.fn(async () => {
      throw failure;
    });

    await expect(
      retry(operation, {
        shouldRetry: () => true,
        totalTimeoutMs: 1_000,
        getMinimumDelayMs: () => 10_000,
      }),
    ).rejects.toBe(failure);
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
