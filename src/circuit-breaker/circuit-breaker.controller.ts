import { Controller, Get, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CircuitBreakerService } from './circuit-breaker.service.js';
// import { CircuitBreakerService } from './circuit-breaker2.service.js';

@Controller('test-circuit')
export class CircuitBreakerController {
  private referenceSequence = 0;

  constructor(private readonly circuitBreakerService: CircuitBreakerService) {}
  @Get()
  async getUser(@Res({ passthrough: true }) response: Response) {
    const referenceId = this.createReferenceId(response);
    return await this.circuitBreakerService.getUsers(referenceId);
  }

  @Post('simulation/recover')
  recoverSimulation() {
    this.circuitBreakerService.setSimulatedFailure(false);

    return { simulatedFailure: false };
  }

  @Get('bulkhead-demo')
  bulkheadDemo(@Res({ passthrough: true }) response: Response) {
    const referenceId = this.createReferenceId(response);
    return this.circuitBreakerService.bulkheadDemo(referenceId);
  }

  private createReferenceId(response: Response): string {
    const referenceId = `REQ-${String(++this.referenceSequence).padStart(4, '0')}`;
    response.setHeader('X-Request-Id', referenceId);
    return referenceId;
  }
}
