import { Module } from '@nestjs/common';
import { StrategyMediumController } from './strategy-medium.controller.js';
import {
  RegularMediumPricing,
  StrategyMediumService,
  VipMediumPricing,
} from './strategy-medium.service.js';

@Module({
  controllers: [StrategyMediumController],
  providers: [RegularMediumPricing, VipMediumPricing, StrategyMediumService],
  exports: [StrategyMediumService],
})
export class StrategyMediumModule {}
