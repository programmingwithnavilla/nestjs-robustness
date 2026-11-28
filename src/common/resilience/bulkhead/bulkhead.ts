import { BulkheadRejectedError } from './bulkhead.error.js';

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
    | 'released';
  readonly activeCount: number;
  readonly queueLength: number;
}

export type BulkheadObserver = (event: BulkheadEvent) => void;

interface BulkheadTrace {
  readonly referenceId: string;
  readonly receivedAt: number;
  readonly onEvent?: BulkheadObserver;
}

export class Bulkhead {
  private activeCount = 0;
  private referenceSequence = 0;

  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrency: number = 2,
    private readonly maxQueueSize = 2,
  ) {
    if (!Number.isSafeInteger(maxConcurrency) || maxConcurrency < 1) {
      throw new RangeError('maxConcurrency must be a positive safe integer');
    }

    if (!Number.isSafeInteger(maxQueueSize) || maxQueueSize < 1) {
      throw new RangeError('maxQueueSize must be a positive safe integer');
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

    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.emit('acquired', trace);
        resolve();
      });
      this.emit('queued', trace);
    });
  }

  private release(trace: BulkheadTrace): void {
    const next = this.queue.shift();
    if (next) {
      this.emit('handoff', trace);
      next();
    } else {
      this.activeCount -= 1;
      this.emit('released', trace);
    }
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
