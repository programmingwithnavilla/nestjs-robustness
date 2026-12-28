import { LoadSheddingRejectedError } from './load-shedding.error.js';
import { LoadShedding } from './load-shedding.js';

describe('LoadShedding', () => {
  it('reserves capacity for critical work and immediately rejects excess load', async () => {
    const shedder = new LoadShedding({
      maxConcurrency: 2,
      reservedForCritical: 1,
    });
    let finishNormal!: (value: string) => void;
    let finishCritical!: (value: string) => void;
    const normal = new Promise<string>((resolve) => {
      finishNormal = resolve;
    });
    const critical = new Promise<string>((resolve) => {
      finishCritical = resolve;
    });
    const normalWork = shedder.execute(() => normal);
    const rejectedOperation = vi.fn();

    await expect(shedder.execute(rejectedOperation)).rejects.toMatchObject({
      reason: 'reserved-capacity',
      priority: 'normal',
    });
    const criticalWork = shedder.execute(() => critical, 'critical');
    await expect(
      shedder.execute(rejectedOperation, 'critical'),
    ).rejects.toMatchObject({
      reason: 'capacity',
      priority: 'critical',
    });
    expect(rejectedOperation).not.toHaveBeenCalled();
    expect(shedder.snapshot.activeCount).toBe(2);

    finishNormal('normal');
    await expect(normalWork).resolves.toBe('normal');
    await expect(shedder.execute(() => 'accepted')).resolves.toBe('accepted');
    finishCritical('critical');
    await expect(criticalWork).resolves.toBe('critical');
    expect(shedder.snapshot.activeCount).toBe(0);
  });

  it('uses the shedding policy without leaking an admission slot', async () => {
    const shedder = new LoadShedding({
      maxConcurrency: 1,
      shouldShed: ({ priority }) => priority === 'normal',
    });
    const rejectedOperation = vi.fn();
    await expect(shedder.execute(rejectedOperation)).rejects.toMatchObject({
      reason: 'policy',
    });
    expect(rejectedOperation).not.toHaveBeenCalled();
    await expect(shedder.execute(() => 42, 'critical')).resolves.toBe(42);
    expect(shedder.snapshot.activeCount).toBe(0);
  });

  it('releases admission when a synchronous operation throws', async () => {
    const shedder = new LoadShedding({ maxConcurrency: 1 });
    const failure = new Error('failed');
    await expect(
      shedder.execute(() => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    await expect(shedder.execute(() => 'ok')).resolves.toBe('ok');
  });

  it('permits a fully reserved pool to admit critical work only', async () => {
    const shedder = new LoadShedding({
      maxConcurrency: 1,
      reservedForCritical: 1,
    });
    await expect(shedder.execute(() => 1)).rejects.toBeInstanceOf(
      LoadSheddingRejectedError,
    );
    await expect(shedder.execute(() => 1, 'critical')).resolves.toBe(1);
  });
});
