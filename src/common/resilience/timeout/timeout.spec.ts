import { TimeoutError } from './timeout.error.js';
import { withTimeout } from './timeout.js';

describe('Timeout', () => {
  afterEach(() => vi.useRealTimers());

  it('returns the result and clears the deadline', async () => {
    vi.useFakeTimers();
    await expect(withTimeout(() => 42, { timeoutMs: 100 })).resolves.toBe(42);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects and aborts even when an operation does not observe cancellation', async () => {
    vi.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;

    const result = withTimeout(
      (signal) => {
        receivedSignal = signal;
        return new Promise<never>(() => undefined);
      },
      { timeoutMs: 50 },
    );
    const rejected = expect(result).rejects.toMatchObject({
      name: 'TimeoutError',
      timeoutMs: 50,
    });

    await vi.advanceTimersByTimeAsync(50);
    await rejected;
    expect(receivedSignal?.reason).toBeInstanceOf(TimeoutError);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('preserves the caller cancellation reason and skips cancelled work', async () => {
    const controller = new AbortController();
    const reason = new Error('cancelled');
    controller.abort(reason);
    const operation = vi.fn(() => 'unexpected');

    await expect(
      withTimeout(operation, { timeoutMs: 100, signal: controller.signal }),
    ).rejects.toBe(reason);
    expect(operation).not.toHaveBeenCalled();
  });

  it('releases the deadline on caller cancellation during pending work', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const reason = new Error('caller disconnected');
    const operation = vi.fn(() => new Promise<never>(() => undefined));
    const result = withTimeout(operation, {
      timeoutMs: 1_000,
      signal: controller.signal,
    });
    const rejected = expect(result).rejects.toBe(reason);
    await Promise.resolve();

    controller.abort(reason);
    await rejected;
    expect(operation).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('preserves the original operation error when the deadline has not expired', async () => {
    const error = new Error('operation failed');
    await expect(
      withTimeout(
        () => {
          throw error;
        },
        { timeoutMs: 1_000 },
      ),
    ).rejects.toBe(error);
  });

  it.each([0, -1, Infinity, NaN, 1.5, 2 ** 31])(
    'rejects invalid timer delay %s',
    async (timeoutMs) => {
      await expect(withTimeout(() => 1, { timeoutMs })).rejects.toBeInstanceOf(
        RangeError,
      );
    },
  );
});
