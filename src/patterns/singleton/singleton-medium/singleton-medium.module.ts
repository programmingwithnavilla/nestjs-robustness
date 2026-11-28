import { Module } from '@nestjs/common';
import { SingletonMediumController } from './singleton-medium.controller.js';
import {
  CounterReader,
  CounterWriter,
  SingletonMediumService,
} from './singleton-medium.service.js';

@Module({
  controllers: [SingletonMediumController],
  providers: [SingletonMediumService, CounterReader, CounterWriter],
  exports: [SingletonMediumService, CounterReader, CounterWriter],
})
export class SingletonMediumModule {}
