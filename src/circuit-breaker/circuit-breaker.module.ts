import { Module } from '@nestjs/common';
// import { CircuitBreakerService } from './circuit-breaker2.service.js';
import { CircuitBreakerController } from './circuit-breaker.controller.js';
import { CircuitBreakerService } from './circuit-breaker.service.js';

@Module({
  controllers: [CircuitBreakerController],
  providers: [CircuitBreakerService],
})
export class CircuitBreakerModule {}
