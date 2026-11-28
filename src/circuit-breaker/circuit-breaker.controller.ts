import { Controller, Get, Post } from '@nestjs/common';
import { CircuitBreakerService } from './circuit-breaker.service.js';
// import { CircuitBreakerService } from './circuit-breaker2.service.js';

@Controller('test-circuit')
export class CircuitBreakerController {
  constructor(private readonly circuitBreakerService: CircuitBreakerService) {}
  @Get()
  async getUser() {
    console.log('in getUser');
    return await this.circuitBreakerService.getUsers();
  }

  @Post('simulation/recover')
  recoverSimulation() {
    this.circuitBreakerService.setSimulatedFailure(false);

    return { simulatedFailure: false };
  }

  @Get('bulkhead-demo')
  bulkheadDemo() {
    return this.circuitBreakerService.bulkheadDemo();
  }
}
