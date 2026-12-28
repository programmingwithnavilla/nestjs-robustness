export type LoadPriority = 'normal' | 'critical';

export type LoadSheddingReason = 'capacity' | 'reserved-capacity' | 'policy';

export interface LoadSheddingSnapshot {
  readonly activeCount: number;
  readonly normalActiveCount: number;
  readonly criticalActiveCount: number;
  readonly maxConcurrency: number;
  readonly reservedForCritical: number;
}

export interface LoadSheddingContext extends LoadSheddingSnapshot {
  readonly priority: LoadPriority;
}

export interface LoadSheddingOptions {
  readonly maxConcurrency?: number;
  readonly reservedForCritical?: number;
  readonly shouldShed?: (context: LoadSheddingContext) => boolean;
}
