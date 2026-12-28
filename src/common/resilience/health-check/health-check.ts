import { withTimeout } from '../timeout/timeout.js';
import type {
  HealthCheckDefinition,
  HealthCheckOptions,
  HealthCheckResult,
  HealthCheckScope,
  HealthReport,
} from './health-check.type.js';

export class HealthCheck {
  private readonly checks: readonly Required<HealthCheckDefinition>[];

  constructor(
    checks: readonly HealthCheckDefinition[],
    options: HealthCheckOptions = {},
  ) {
    const defaultTimeoutMs = options.timeoutMs ?? 1_000;
    this.validateTimeout(defaultTimeoutMs);
    const names = new Set<string>();

    this.checks = checks.map((check) => {
      if (
        typeof check.name !== 'string' ||
        check.name.trim().length === 0 ||
        names.has(check.name)
      ) {
        throw new RangeError('Health check names must be non-empty and unique');
      }
      if (typeof check.probe !== 'function') {
        throw new TypeError('Health check probe must be a function');
      }
      names.add(check.name);

      const timeoutMs = check.timeoutMs ?? defaultTimeoutMs;
      const scope = check.scope ?? 'readiness';
      this.validateTimeout(timeoutMs);
      if (scope !== 'readiness' && scope !== 'liveness' && scope !== 'both') {
        throw new RangeError(
          'Health check scope must be readiness, liveness or both',
        );
      }

      return {
        name: check.name,
        probe: check.probe,
        scope,
        timeoutMs,
      };
    });
  }

  async check(
    scope: HealthCheckScope = 'readiness',
    signal?: AbortSignal,
  ): Promise<HealthReport> {
    signal?.throwIfAborted();
    if (scope !== 'readiness' && scope !== 'liveness') {
      throw new RangeError('Health report scope must be readiness or liveness');
    }
    const startedAt = performance.now();
    const checks = await Promise.all(
      this.checks
        .filter((check) => check.scope === scope || check.scope === 'both')
        .map((check) => this.runCheck(check, signal)),
    );
    signal?.throwIfAborted();

    return {
      scope,
      status: checks.every((check) => check.status === 'healthy')
        ? 'healthy'
        : 'unhealthy',
      durationMs: performance.now() - startedAt,
      checks,
    };
  }

  private async runCheck(
    check: Required<HealthCheckDefinition>,
    signal?: AbortSignal,
  ): Promise<HealthCheckResult> {
    const startedAt = performance.now();

    try {
      const healthy = await withTimeout(check.probe, {
        timeoutMs: check.timeoutMs,
        signal,
      });

      return {
        name: check.name,
        status: healthy === true ? 'healthy' : 'unhealthy',
        durationMs: performance.now() - startedAt,
      };
    } catch (error) {
      signal?.throwIfAborted();
      return {
        name: check.name,
        status: 'unhealthy',
        durationMs: performance.now() - startedAt,
        error,
      };
    }
  }

  private validateTimeout(timeoutMs: number): void {
    if (
      !Number.isInteger(timeoutMs) ||
      timeoutMs < 1 ||
      timeoutMs > 2 ** 31 - 1
    ) {
      throw new RangeError(
        'timeoutMs must be an integer between 1 and 2147483647',
      );
    }
  }
}
