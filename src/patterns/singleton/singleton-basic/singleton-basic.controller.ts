import { Controller, Get, Inject, Post } from '@nestjs/common';
import { SingletonBasicService } from './singleton-basic.service.js';

@Controller('patterns/singleton/basic')
export class SingletonBasicController {
  constructor(
    @Inject(SingletonBasicService)
    private readonly counter: SingletonBasicService,
  ) {}

  @Get()
  read() {
    return this.counter.snapshot();
  }

  @Post('increment')
  increment() {
    return this.counter.increment();
  }
}
