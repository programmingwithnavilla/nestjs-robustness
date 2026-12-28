export interface BackpressureOptions {
  readonly capacity?: number;
  readonly maxPendingProducers?: number;
  readonly maxPendingConsumers?: number;
}

export type BackpressureParticipant = 'producer' | 'consumer';

export interface BackpressureSnapshot {
  readonly bufferedCount: number;
  readonly pendingProducers: number;
  readonly pendingConsumers: number;
  readonly closed: boolean;
}
