import { TimeoutError } from '../timeout/timeout.error.js';
import { HealthCheck } from './health-check.js';

describe('HealthCheck', () => {
  afterEach(() => vi.useRealTimers());

  it('assesses readiness and liveness separately', async () => {
    const dependency = vi.fn(() => false);
    const process = vi.fn(() => true);
    const shared = vi.fn(() => true);
    const health = new HealthCheck([
      { name: 'dependency', probe: dependency },
      { name: 'process', probe: process, scope: 'liveness' },
      { name: 'shared', probe: shared, scope: 'both' },
    ]);

    await expect(health.check()).resolves.toMatchObject({
      status: 'unhealthy',
      checks: [
        { name: 'dependency', status: 'unhealthy' },
        { name: 'shared', status: 'healthy' },
      ],
    });
    expect(process).not.toHaveBeenCalled();

    await expect(health.check('liveness')).resolves.toMatchObject({
      status: 'healthy',
      checks: [
        { name: 'process', status: 'healthy' },
        { name: 'shared', status: 'healthy' },
      ],
    });
    expect(dependency).toHaveBeenCalledTimes(1);
    expect(shared).toHaveBeenCalledTimes(2);
  });

  it('runs probes independently and reports both errors and timeout', async () => {
    vi.useFakeTimers();
    const failure = new Error('probe failed');
    let slowSignal: AbortSignal | undefined;
    const fast = vi.fn(() => true);
    const health = new HealthCheck([
      {
        name: 'slow',
        timeoutMs: 20,
        probe: (signal) => {
          slowSignal = signal;
          return new Promise<boolean>(() => undefined);
        },
      },
      { name: 'fast', probe: fast },
      {
        name: 'error',
        probe: () => {
          throw failure;
        },
      },
    ]);

    const report = health.check();
    await vi.advanceTimersByTimeAsync(0);
    expect(fast).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(20);
    const result = await report;
    expect(result.status).toBe('unhealthy');
    expect(result.checks).toMatchObject([
      { name: 'slow', status: 'unhealthy', error: expect.any(TimeoutError) },
      { name: 'fast', status: 'healthy' },
      { name: 'error', status: 'unhealthy', error: failure },
    ]);
    expect(slowSignal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('propagates caller cancellation and clears probe deadlines', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const reason = new Error('cancelled');
    const health = new HealthCheck([
      { name: 'slow', probe: () => new Promise<boolean>(() => undefined) },
    ]);

    const result = health.check('readiness', controller.signal);
    const assertion = expect(result).rejects.toBe(reason);
    controller.abort(reason);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('validates duplicate check names and timer values eagerly', () => {
    const check = { name: 'duplicate', probe: () => true };
    expect(() => new HealthCheck([check, check])).toThrow(RangeError);
    expect(() => new HealthCheck([{ ...check, timeoutMs: 0 }])).toThrow(
      RangeError,
    );
  });
});
