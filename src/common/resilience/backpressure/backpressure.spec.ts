import {
  BackpressureClosedError,
  BackpressureRejectedError,
} from './backpressure.error.js';
import { Backpressure } from './backpressure.js';

describe('Backpressure', () => {
  it('blocks producers until capacity is available and preserves FIFO order', async () => {
    const buffer = new Backpressure<number>({
      capacity: 1,
      maxPendingProducers: 2,
    });
    await buffer.enqueue(1);
    const second = buffer.enqueue(2);
    const third = buffer.enqueue(3);

    expect(buffer.snapshot).toMatchObject({
      bufferedCount: 1,
      pendingProducers: 2,
    });
    await expect(buffer.enqueue(4)).rejects.toBeInstanceOf(
      BackpressureRejectedError,
    );
    await expect(buffer.dequeue()).resolves.toBe(1);
    await second;
    expect(buffer.snapshot).toMatchObject({
      bufferedCount: 1,
      pendingProducers: 1,
    });

    await expect(buffer.dequeue()).resolves.toBe(2);
    await third;
    await expect(buffer.dequeue()).resolves.toBe(3);
    expect(buffer.snapshot).toMatchObject({
      bufferedCount: 0,
      pendingProducers: 0,
    });
  });

  it('cancels a waiting producer without losing capacity or accepting its value', async () => {
    const buffer = new Backpressure<number>({ capacity: 1 });
    await buffer.enqueue(1);
    const controller = new AbortController();
    const reason = new Error('cancelled');
    const cancelled = buffer.enqueue(2, controller.signal);
    const assertion = expect(cancelled).rejects.toBe(reason);
    controller.abort(reason);
    await assertion;

    expect(buffer.snapshot.pendingProducers).toBe(0);
    const next = buffer.enqueue(3);
    await expect(buffer.dequeue()).resolves.toBe(1);
    await next;
    await expect(buffer.dequeue()).resolves.toBe(3);
  });

  it('does not accept an aborted producer during a reentrant dequeue', async () => {
    const buffer = new Backpressure<number>({ capacity: 1 });
    await buffer.enqueue(1);
    const controller = new AbortController();
    const reason = new Error('cancelled');
    let read: Promise<number> | undefined;
    controller.signal.addEventListener('abort', () => {
      read = buffer.dequeue();
    });

    const pending = buffer.enqueue(2, controller.signal);
    const assertion = expect(pending).rejects.toBe(reason);
    controller.abort(reason);
    await assertion;
    await expect(read).resolves.toBe(1);
    expect(buffer.snapshot.bufferedCount).toBe(0);
  });

  it('matches waiting consumers directly and removes aborted consumers', async () => {
    const buffer = new Backpressure<string>({
      capacity: 1,
      maxPendingConsumers: 2,
    });
    const controller = new AbortController();
    const reason = new Error('cancelled consumer');
    const cancelled = buffer.dequeue(controller.signal);
    const assertion = expect(cancelled).rejects.toBe(reason);
    const next = buffer.dequeue();
    await expect(buffer.dequeue()).rejects.toBeInstanceOf(
      BackpressureRejectedError,
    );

    controller.abort(reason);
    await assertion;
    await buffer.enqueue('value');
    await expect(next).resolves.toBe('value');
    expect(buffer.snapshot).toMatchObject({
      bufferedCount: 0,
      pendingConsumers: 0,
    });
  });

  it('closes pending producers and allows accepted values to be drained', async () => {
    const buffer = new Backpressure<number>({ capacity: 1 });
    await buffer.enqueue(1);
    const pending = buffer.enqueue(2);
    const assertion = expect(pending).rejects.toBeInstanceOf(
      BackpressureClosedError,
    );
    buffer.close();
    await assertion;

    await expect(buffer.enqueue(3)).rejects.toBeInstanceOf(
      BackpressureClosedError,
    );
    await expect(buffer.dequeue()).resolves.toBe(1);
    await expect(buffer.dequeue()).rejects.toBeInstanceOf(
      BackpressureClosedError,
    );
  });

  it('closes pending consumers and remains closed', async () => {
    const buffer = new Backpressure<number>();
    const pending = buffer.dequeue();
    const assertion = expect(pending).rejects.toBeInstanceOf(
      BackpressureClosedError,
    );
    buffer.close();
    buffer.close();
    await assertion;
    expect(buffer.snapshot).toMatchObject({
      closed: true,
      pendingConsumers: 0,
    });
  });
});
