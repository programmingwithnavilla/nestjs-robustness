import { Module } from '@nestjs/common';
import { CounterService } from './counter.service.js';
import { CounterIncrementController } from './counter-increment.controller.js';
import { CounterReadController } from './counter-read.controller.js';

@Module({
  controllers: [CounterIncrementController, CounterReadController],
  providers: [CounterService],
})
export class SingeltonModule {}
