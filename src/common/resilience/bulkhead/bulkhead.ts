import {
  BulkheadRejectedError,
  BulkheadQueueTimeoutError,
} from './bulkhead.error.js';

export interface BulkheadEvent {
  readonly event:
    | 'received'
    | 'queued'
    | 'acquired'
    | 'started'
    | 'completed'
    | 'failed'
    | 'rejected'
    | 'handoff'
    | 'released'
    | 'queue_timeout';

  readonly activeCount: number;
  readonly queueLength: number;
}

export type BulkheadObserver = (event: BulkheadEvent) => void;

interface BulkheadTrace {
  readonly referenceId: string;
  readonly receivedAt: number;
  readonly onEvent?: BulkheadObserver;
}

interface QueueEntry {
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
  readonly timeoutId: ReturnType<typeof setTimeout>;
  readonly expireAt: number;
  readonly trace: BulkheadTrace;
}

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

    if (!Number.isSafeInteger(maxQueueSize) || maxQueueSize < 1) {
      throw new RangeError('maxQueueSize must be a positive safe integer');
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
  ): Promise<T> {
    const trace: BulkheadTrace = {
      referenceId: referenceId ?? `BULK-${++this.referenceSequence}`,
      receivedAt: performance.now(),
      onEvent,
    };

    this.emit('received', trace);
    await this.acquire(trace);

    try {
      this.emit('started', trace);
      const result = await operation();
      this.emit('completed', trace);
      return result;
    } catch (error) {
      this.emit('failed', trace);
      throw error;
    } finally {
      this.release(trace);
    }
  }

  private async acquire(trace: BulkheadTrace): Promise<void> {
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
        timeoutId: setTimeout(() => {
          const index = this.queue.indexOf(entry);
          if (index === -1) return;
          this.queue.splice(index, 1);
          this.emit('queue_timeout', trace);
          reject(new BulkheadQueueTimeoutError(this.queueTimeoutMs));
        }, this.queueTimeoutMs),
      };

      this.queue.push(entry);
      this.emit('queued', trace);
    });
  }

  private release(trace: BulkheadTrace): void {
    let next = this.queue.shift();
    while (next) {
      clearTimeout(next.timeoutId);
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
