import type { LoadPriority, LoadSheddingReason } from './load-shedding.type.js';

export class LoadSheddingRejectedError extends Error {
  constructor(
    readonly reason: LoadSheddingReason,
    readonly priority: LoadPriority,
  ) {
    super(`Load shedding rejected a ${priority} operation (${reason})`);
    this.name = 'LoadSheddingRejectedError';
  }
}
