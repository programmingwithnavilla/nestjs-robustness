export type HealthCheckScope = 'readiness' | 'liveness';

export type HealthStatus = 'healthy' | 'unhealthy';

export interface HealthCheckDefinition {
  readonly name: string;
  readonly probe: (signal: AbortSignal) => boolean | PromiseLike<boolean>;
  readonly scope?: HealthCheckScope | 'both';
  readonly timeoutMs?: number;
}

export interface HealthCheckOptions {
  readonly timeoutMs?: number;
}

export interface HealthCheckResult {
  readonly name: string;
  readonly status: HealthStatus;
  readonly durationMs: number;
  readonly error?: unknown;
}

export interface HealthReport {
  readonly scope: HealthCheckScope;
  readonly status: HealthStatus;
  readonly durationMs: number;
  readonly checks: readonly HealthCheckResult[];
}
