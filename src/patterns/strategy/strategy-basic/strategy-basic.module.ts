import { Module } from '@nestjs/common';
import { StrategyBasicController } from './strategy-basic.controller.js';
import { StrategyBasicService } from './strategy-basic.service.js';

@Module({
  controllers: [StrategyBasicController],
  providers: [StrategyBasicService],
  exports: [StrategyBasicService],
})
export class StrategyBasicModule {}
