import { Controller, Get } from '@nestjs/common';
import { CounterService } from './counter.service.js';

@Controller('singleton')
export class CounterReadController {
  constructor(private readonly counterService: CounterService) {}

  @Get('count')
  getCount() {
    return {
      count: this.counterService.getCount(),
    };
  }
}
