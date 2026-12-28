import { CircuitBreaker } from './circuit-breaker.js';
import { CircuitBreakerRejectedError } from './circuit-breaker.error.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe('CircuitBreaker', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens after the threshold, allows one recovery probe and closes on success', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      openDurationMs: 100,
      shouldCountFailure: () => true,
    });
    const failure = new Error('temporary');
    const fail = async () => {
      throw failure;
    };

    await expect(breaker.execute(fail)).rejects.toBe(failure);
    expect(breaker.getSnapshot()).toMatchObject({
      status: 'Closed',
      failureCount: 1,
    });
    await expect(breaker.execute(fail)).rejects.toBe(failure);
    expect(breaker.getSnapshot()).toMatchObject({
      status: 'Open',
      retryAfterMs: 100,
    });
    const operation = vi.fn(async () => 1);
    await expect(breaker.execute(operation)).rejects.toBeInstanceOf(
      CircuitBreakerRejectedError,
    );
    expect(operation).not.toHaveBeenCalled();

    clock.mockReturnValue(100);
    const recovery = deferred<string>();
    const probe = breaker.execute(() => recovery.promise);
    expect(breaker.getSnapshot()).toMatchObject({
      status: 'HalfOpen',
      probeInFlight: true,
    });
    await expect(breaker.execute(operation)).rejects.toBeInstanceOf(
      CircuitBreakerRejectedError,
    );
    recovery.resolve('healthy');
    await expect(probe).resolves.toBe('healthy');
    expect(breaker.getSnapshot()).toMatchObject({
      status: 'Closed',
      failureCount: 0,
      probeInFlight: false,
    });
  });

  it('ignores completions from operations admitted before the circuit opens', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 1,
      shouldCountFailure: () => true,
    });
    const delayed = deferred<string>();
    const stale = breaker.execute(() => delayed.promise);
    await expect(
      breaker.execute(async () => {
        throw new Error('failure');
      }),
    ).rejects.toThrow('failure');
    delayed.resolve('old success');
    await expect(stale).resolves.toBe('old success');
    expect(breaker.getSnapshot().status).toBe('Open');
  });
});
