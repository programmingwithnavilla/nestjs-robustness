import { TimeoutError } from '../timeout/timeout.error.js';
import {
  GracefulShutdownRejectedError,
  GracefulShutdownTimeoutError,
} from './graceful-shutdown.error.js';
import { GracefulShutdown } from './graceful-shutdown.js';

describe('GracefulShutdown', () => {
  afterEach(() => vi.useRealTimers());

  it('stops admissions immediately, drains current work and shuts down once', async () => {
    let finish!: (value: string) => void;
    const pending = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const cleanup = vi.fn();
    const shutdown = new GracefulShutdown({ cleanup });
    const work = shutdown.execute(() => pending);

    const closing = shutdown.shutdown();
    expect(shutdown.shutdown()).toBe(closing);
    expect(shutdown.snapshot).toEqual({ status: 'Draining', activeCount: 1 });
    expect(cleanup).not.toHaveBeenCalled();

    const newOperation = vi.fn();
    await expect(shutdown.execute(newOperation)).rejects.toBeInstanceOf(
      GracefulShutdownRejectedError,
    );
    expect(newOperation).not.toHaveBeenCalled();

    finish('finished');
    await expect(work).resolves.toBe('finished');
    await closing;
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(shutdown.snapshot).toEqual({ status: 'Closed', activeCount: 0 });
    expect(shutdown.shutdown()).toBe(closing);
  });

  it('signals unfinished operations after the drain timeout and still runs cleanup', async () => {
    vi.useFakeTimers();
    let workSignal: AbortSignal | undefined;
    const cleanup = vi.fn(() => undefined);
    const shutdown = new GracefulShutdown({ drainTimeoutMs: 30, cleanup });
    const work = shutdown.execute((signal) => {
      workSignal = signal;
      return new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), {
          once: true,
        });
      });
    });

    const workAssertion = expect(work).rejects.toBeInstanceOf(
      GracefulShutdownTimeoutError,
    );
    const closing = shutdown.shutdown();
    const closingAssertion = expect(closing).rejects.toMatchObject({
      timeoutMs: 30,
      activeCount: 1,
    });

    await vi.advanceTimersByTimeAsync(30);
    await Promise.all([workAssertion, closingAssertion]);
    expect(workSignal?.aborted).toBe(true);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(shutdown.snapshot).toEqual({ status: 'Closed', activeCount: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('bounds unresponsive cleanup and stays closed when cleanup fails', async () => {
    vi.useFakeTimers();
    const shutdown = new GracefulShutdown({
      cleanupTimeoutMs: 20,
      cleanup: () => new Promise<void>(() => undefined),
    });
    const closing = shutdown.shutdown();
    const assertion = expect(closing).rejects.toBeInstanceOf(TimeoutError);

    await vi.advanceTimersByTimeAsync(20);
    await assertion;
    expect(shutdown.snapshot.status).toBe('Closed');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('drains failed operations without making the shutdown itself fail', async () => {
    const shutdown = new GracefulShutdown();
    const failure = new Error('failed request');
    await expect(
      shutdown.execute(() => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    await expect(shutdown.shutdown()).resolves.toBeUndefined();
    expect(shutdown.snapshot.activeCount).toBe(0);
  });
});
