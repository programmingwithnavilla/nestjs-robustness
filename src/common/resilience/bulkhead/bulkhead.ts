import {
  BulkheadRejectedError,
  BulkheadQueueTimeoutError,
} from './bulkhead.error.js';
import type {
  QueueEntry,
  BulkheadObserver,
  BulkheadTrace,
  BulkheadEvent,
} from './bulkhead.type.js';

export class Bulkhead {
  private activeCount = 0;
  private referenceSequence = 0;
  private readonly queue: QueueEntry[] = [];

  constructor(
    private readonly maxConcurrency: number = 2,
    private readonly maxQueueSize = 2,
    private readonly queueTimeoutMs: number = 3_000,
  ) {
    if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency < 1) {
      throw new RangeError('maxConcurrency must be a positive safe integer');
    }

    if (!Number.isSafeInteger(maxQueueSize) || maxQueueSize < 0) {
      throw new RangeError('maxQueueSize must be a non-negative safe integer');
    }

    if (
      !Number.isSafeInteger(queueTimeoutMs) ||
      queueTimeoutMs < 1 ||
      queueTimeoutMs > 2 ** 31 - 1
    ) {
      throw new RangeError(
        'queueTimeoutMs must be an integer between 1 and 2147483647',
      );
    }
  }

  async execute<T>(
    operation: () => Promise<T>,
    onEvent?: BulkheadObserver,
    referenceId?: string,
    signal?: AbortSignal,
  ): Promise<T> {
    const trace: BulkheadTrace = {
      referenceId: referenceId ?? `BULK-${++this.referenceSequence}`,
      receivedAt: performance.now(),
      onEvent,
      signal,
    };

    this.emit('received', trace);
    await this.acquire(trace);

    try {
      trace.signal?.throwIfAborted();
      this.emit('started', trace);
      const result = await operation();
      this.emit('completed', trace);
      return result;
    } catch (error) {
      const cancelled = trace.signal?.aborted && error === trace.signal.reason;
      this.emit(cancelled ? 'cancelled' : 'failed', trace);
      throw error;
    } finally {
      this.release(trace);
    }
  }

  private async acquire(trace: BulkheadTrace): Promise<void> {
    if (trace.signal?.aborted) {
      this.emit('cancelled', trace);
      trace.signal.throwIfAborted();
    }
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++;
      this.emit('acquired', trace);
      return;
    }

    if (this.queue.length >= this.maxQueueSize) {
      this.emit('rejected', trace);
      throw new BulkheadRejectedError();
    }

    return new Promise<void>((resolve, reject) => {
      const entry: QueueEntry = {
        resolve,
        reject,
        trace,
        expireAt: performance.now() + this.queueTimeoutMs,
        onAbort: () => {
          if (!this.removeEntry(entry)) {
            return;
          }
          this.emit('cancelled', trace);
          reject(trace.signal?.reason);
        },
        timeoutId: setTimeout(() => {
          if (!this.removeEntry(entry)) {
            return;
          }
          this.emit('queue_timeout', trace);

          reject(new BulkheadQueueTimeoutError(this.queueTimeoutMs));
        }, this.queueTimeoutMs),
      };

      this.queue.push(entry);
      trace.signal?.addEventListener('abort', entry.onAbort, { once: true });
      this.emit('queued', trace);
      if (trace.signal?.aborted) {
        entry.onAbort();
      }
    });
  }

  private cleanupEntry(entry: QueueEntry): void {
    clearTimeout(entry.timeoutId);
    entry.trace.signal?.removeEventListener('abort', entry.onAbort);
  }

  private removeEntry(entry: QueueEntry): boolean {
    const index = this.queue.indexOf(entry);

    if (index === -1) return false;

    this.queue.splice(index, 1);
    this.cleanupEntry(entry);

    return true;
  }
  private release(trace: BulkheadTrace): void {
    let next = this.queue.shift();
    while (next) {
      this.cleanupEntry(next);
      if (next.trace.signal?.aborted) {
        this.emit('cancelled', next.trace);
        next.reject(next.trace.signal.reason);
        next = this.queue.shift();
        continue;
      }
      if (performance.now() < next.expireAt) {
        this.emit('handoff', trace);
        this.emit('acquired', next.trace);

        next.resolve();
        return;
      }
      this.emit('queue_timeout', next.trace);
      next.reject(new BulkheadQueueTimeoutError(this.queueTimeoutMs));
      next = this.queue.shift();
    }

    this.activeCount--;
    this.emit('released', trace);
  }

  private emit(event: BulkheadEvent['event'], trace: BulkheadTrace): void {
    try {
      const elapsedMs = Math.round(performance.now() - trace.receivedAt);
      console.log(
        `[Bulkhead][${trace.referenceId}] ${event} active=${this.activeCount} queued=${this.queue.length} elapsedMs=${elapsedMs}`,
      );
      trace.onEvent?.({
        event,
        activeCount: this.activeCount,
        queueLength: this.queue.length,
      });
    } catch {
      // A logging failure must not change admission or leak a reserved slot.
    }
  }
}
