import {
  BackpressureClosedError,
  BackpressureRejectedError,
} from './backpressure.error.js';
import type {
  BackpressureOptions,
  BackpressureSnapshot,
} from './backpressure.type.js';

interface Pending<TData, TResult> {
  readonly data: TData;
  readonly signal?: AbortSignal;
  readonly resolve: (value: TResult) => void;
  readonly reject: (reason: unknown) => void;
}

export class Backpressure<T> {
  private readonly buffer: T[] = [];
  private readonly producers: Pending<T, void>[] = [];
  private readonly consumers: Pending<undefined, T>[] = [];
  private readonly capacity: number;
  private readonly maxPendingProducers: number;
  private readonly maxPendingConsumers: number;
  private closed = false;

  constructor(options: BackpressureOptions = {}) {
    this.capacity = options.capacity ?? 16;
    this.maxPendingProducers = options.maxPendingProducers ?? this.capacity;
    this.maxPendingConsumers = options.maxPendingConsumers ?? this.capacity;

    this.validateLimit(this.capacity, 'capacity', 1);
    this.validateLimit(this.maxPendingProducers, 'maxPendingProducers', 0);
    this.validateLimit(this.maxPendingConsumers, 'maxPendingConsumers', 0);
  }

  get snapshot(): BackpressureSnapshot {
    return {
      bufferedCount: this.buffer.length,
      pendingProducers: this.producers.length,
      pendingConsumers: this.consumers.length,
      closed: this.closed,
    };
  }

  async enqueue(value: T, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    if (this.closed) {
      throw new BackpressureClosedError();
    }

    const consumer = this.takePending(this.consumers);
    if (consumer) {
      consumer.resolve(value);
      return;
    }

    if (this.buffer.length < this.capacity) {
      this.buffer.push(value);
      return;
    }

    if (this.producers.length >= this.maxPendingProducers) {
      throw new BackpressureRejectedError('producer');
    }

    return this.wait(this.producers, value, signal);
  }

  async dequeue(signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    if (this.buffer.length > 0) {
      const value = this.buffer[0];
      this.buffer.shift();

      const producer = this.takePending(this.producers);
      if (producer) {
        this.buffer.push(producer.data);
        producer.resolve(undefined);
      }

      return value;
    }

    if (this.closed) {
      throw new BackpressureClosedError();
    }

    if (this.consumers.length >= this.maxPendingConsumers) {
      throw new BackpressureRejectedError('consumer');
    }

    return this.wait(this.consumers, undefined, signal);
  }

  close(): void {
    if (this.closed) {
      return;
    }

    this.closed = true;
    // Values already in the buffer remain available to consumers.
    for (const producer of this.producers.splice(0)) {
      producer.reject(new BackpressureClosedError());
    }
    for (const consumer of this.consumers.splice(0)) {
      consumer.reject(new BackpressureClosedError());
    }
  }

  private wait<TData, TResult>(
    queue: Pending<TData, TResult>[],
    data: TData,
    signal?: AbortSignal,
  ): Promise<TResult> {
    return new Promise<TResult>((resolve, reject) => {
      const cleanup = (): void => {
        signal?.removeEventListener('abort', onAbort);
      };

      const entry: Pending<TData, TResult> = {
        data,
        signal,
        resolve: (value) => {
          cleanup();
          resolve(value);
        },
        reject: (reason) => {
          cleanup();
          reject(reason);
        },
      };

      const onAbort = (): void => {
        const index = queue.indexOf(entry);
        if (index !== -1) {
          queue.splice(index, 1);
          entry.reject(signal?.reason);
        }
      };

      queue.push(entry);
      signal?.addEventListener('abort', onAbort, { once: true });
      if (signal?.aborted) {
        onAbort();
      }
    });
  }

  private takePending<TData, TResult>(
    queue: Pending<TData, TResult>[],
  ): Pending<TData, TResult> | undefined {
    let entry = queue.shift();
    while (entry?.signal?.aborted) {
      // Another abort listener may have re-entered the buffer before ours ran.
      entry.reject(entry.signal.reason);
      entry = queue.shift();
    }
    return entry;
  }

  private validateLimit(value: number, name: string, minimum: number): void {
    if (!Number.isSafeInteger(value) || value < minimum) {
      throw new RangeError(
        `${name} must be a safe integer of at least ${minimum}`,
      );
    }
  }
}
