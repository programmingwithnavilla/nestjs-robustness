import { Module } from '@nestjs/common';
import { CircuitBreakerModule } from '../circuit-breaker/circuit-breaker.module.js';
import { BackpressureController } from './backpressure/backpressure.controller.js';
import { BulkheadController } from './bulkhead/bulkhead.controller.js';
import { ChaosTestingController } from './chaos-testing/chaos-testing.controller.js';
import { DeadLetterQueueController } from './dead-letter-queue/dead-letter-queue.controller.js';
import { ExceptionHandlingController } from './exception-handling/exception-handling.controller.js';
import { ExponentialBackoffController } from './exponential-backoff/exponential-backoff.controller.js';
import { FallbackController } from './fallback/fallback.controller.js';
import { GracefulDegradationController } from './graceful-degradation/graceful-degradation.controller.js';
import { GracefulShutdownController } from './graceful-shutdown/graceful-shutdown.controller.js';
import { HealthCheckController } from './health-check/health-check.controller.js';
import { IdempotencyController } from './idempotency/idempotency.controller.js';
import { LoadSheddingController } from './load-shedding/load-shedding.controller.js';
import { RateLimitingController } from './rate-limiting/rate-limiting.controller.js';
import { RetryController } from './retry/retry.controller.js';
import { TimeoutController } from './timeout/timeout.controller.js';
import { ValidationController } from './validation/validation.controller.js';

@Module({
  imports: [CircuitBreakerModule],
  controllers: [
    ValidationController,
    ExceptionHandlingController,
    TimeoutController,
    RetryController,
    ExponentialBackoffController,
    FallbackController,
    RateLimitingController,
    HealthCheckController,
    GracefulShutdownController,
    BulkheadController,
    IdempotencyController,
    BackpressureController,
    LoadSheddingController,
    DeadLetterQueueController,
    GracefulDegradationController,
    ChaosTestingController,
  ],
})
export class ResilienceModule {}
