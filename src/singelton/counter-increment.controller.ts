import { Controller, Post } from '@nestjs/common';
import { CounterService } from './counter.service.js';

@Controller('singleton/increment')
export class CounterIncrementController {
  constructor(private readonly counterService: CounterService) {}

  @Post()
  increment() {
    return {
      count: this.counterService.increment(),
    };
  }
}
