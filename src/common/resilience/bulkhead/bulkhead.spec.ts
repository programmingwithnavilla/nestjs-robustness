import { Bulkhead } from './bulkhead.js';
import {
  BulkheadQueueTimeoutError,
  BulkheadRejectedError,
} from './bulkhead.error.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe('Bulkhead', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('limits concurrent operations and hands off a finished slot in FIFO order', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const bulkhead = new Bulkhead(1, 2);
    const active = deferred<string>();
    const order: string[] = [];
    const first = bulkhead.execute(() => active.promise);
    const second = bulkhead.execute(async () => {
      order.push('second');
    });
    const third = bulkhead.execute(async () => {
      order.push('third');
    });
    await expect(
      bulkhead.execute(async () => undefined),
    ).rejects.toBeInstanceOf(BulkheadRejectedError);
    expect(order).toEqual([]);
    active.resolve('first');
    await Promise.all([first, second, third]);
    expect(order).toEqual(['second', 'third']);
  });

  it('reclaims a cancelled or timed-out waiting slot', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.useFakeTimers();
    const bulkhead = new Bulkhead(1, 1, 50);
    const active = deferred<void>();
    const first = bulkhead.execute(() => active.promise);
    const controller = new AbortController();
    const waiting = bulkhead.execute(
      async () => 'never',
      undefined,
      undefined,
      controller.signal,
    );
    const cancelled = expect(waiting).rejects.toThrow('cancelled');
    controller.abort(new Error('cancelled'));
    await cancelled;

    const timedOut = expect(
      bulkhead.execute(async () => 'never'),
    ).rejects.toBeInstanceOf(BulkheadQueueTimeoutError);
    await vi.advanceTimersByTimeAsync(50);
    await timedOut;
    const admitted = bulkhead.execute(async () => 'next');
    active.resolve(undefined);
    await first;
    await expect(admitted).resolves.toBe('next');
  });

  it('allows fail-fast operation without a waiting queue', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const bulkhead = new Bulkhead(1, 0);
    const active = deferred<void>();
    const first = bulkhead.execute(() => active.promise);
    await expect(
      bulkhead.execute(async () => undefined),
    ).rejects.toBeInstanceOf(BulkheadRejectedError);
    active.resolve(undefined);
    await first;
  });
});
