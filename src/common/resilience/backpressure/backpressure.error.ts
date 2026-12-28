import type { BackpressureParticipant } from './backpressure.type.js';

export class BackpressureRejectedError extends Error {
  constructor(readonly participant: BackpressureParticipant) {
    super(`Backpressure ${participant} wait queue is full`);
    this.name = 'BackpressureRejectedError';
  }
}

export class BackpressureClosedError extends Error {
  constructor() {
    super('Backpressure buffer is closed');
    this.name = 'BackpressureClosedError';
  }
}
