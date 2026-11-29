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
    | 'queue_timeout'
    | 'cancelled';

  readonly activeCount: number;
  readonly queueLength: number;
}

export type BulkheadObserver = (event: BulkheadEvent) => void;

export interface BulkheadTrace {
  readonly referenceId: string;
  readonly receivedAt: number;
  readonly onEvent?: BulkheadObserver;
  readonly signal?: AbortSignal;
}

export interface QueueEntry {
  readonly resolve: () => void;
  readonly reject: (reason: unknown) => void;
  readonly timeoutId: ReturnType<typeof setTimeout>;
  readonly expireAt: number;
  readonly trace: BulkheadTrace;
  readonly onAbort: () => void;
}
