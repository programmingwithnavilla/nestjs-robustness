import { Module } from '@nestjs/common';
import { ExtTestController } from './ext-test.controller.js';
import { ExtTestService } from './ext-test.service.js';

@Module({
  controllers: [ExtTestController],
  providers: [ExtTestService],
})
export class ExtTestModule {}
