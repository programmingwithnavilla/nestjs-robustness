import { LoadSheddingRejectedError } from './load-shedding.error.js';
import type {
  LoadPriority,
  LoadSheddingOptions,
  LoadSheddingSnapshot,
} from './load-shedding.type.js';

export class LoadShedding {
  private readonly maxConcurrency: number;
  private readonly reservedForCritical: number;
  private readonly shouldShed?: LoadSheddingOptions['shouldShed'];
  private normalActiveCount = 0;
  private criticalActiveCount = 0;

  constructor(options: LoadSheddingOptions = {}) {
    this.maxConcurrency = options.maxConcurrency ?? 10;
    this.reservedForCritical = options.reservedForCritical ?? 0;
    this.shouldShed = options.shouldShed;

    if (!Number.isSafeInteger(this.maxConcurrency) || this.maxConcurrency < 1) {
      throw new RangeError('maxConcurrency must be a positive safe integer');
    }
    if (
      !Number.isSafeInteger(this.reservedForCritical) ||
      this.reservedForCritical < 0 ||
      this.reservedForCritical > this.maxConcurrency
    ) {
      throw new RangeError(
        'reservedForCritical must be between 0 and maxConcurrency',
      );
    }
  }

  get snapshot(): LoadSheddingSnapshot {
    return {
      activeCount: this.normalActiveCount + this.criticalActiveCount,
      normalActiveCount: this.normalActiveCount,
      criticalActiveCount: this.criticalActiveCount,
      maxConcurrency: this.maxConcurrency,
      reservedForCritical: this.reservedForCritical,
    };
  }

  async execute<T>(
    operation: () => T | PromiseLike<T>,
    priority: LoadPriority = 'normal',
  ): Promise<T> {
    if (priority !== 'normal' && priority !== 'critical') {
      throw new RangeError('Load priority must be normal or critical');
    }
    const snapshot = this.snapshot;
    if (snapshot.activeCount >= this.maxConcurrency) {
      throw new LoadSheddingRejectedError('capacity', priority);
    }

    if (
      priority === 'normal' &&
      this.normalActiveCount >= this.maxConcurrency - this.reservedForCritical
    ) {
      throw new LoadSheddingRejectedError('reserved-capacity', priority);
    }

    if (priority === 'normal') {
      this.normalActiveCount++;
    } else {
      this.criticalActiveCount++;
    }

    try {
      if (this.shouldShed?.({ ...snapshot, priority })) {
        throw new LoadSheddingRejectedError('policy', priority);
      }
      return await operation();
    } finally {
      if (priority === 'normal') {
        this.normalActiveCount--;
      } else {
        this.criticalActiveCount--;
      }
    }
  }
}
