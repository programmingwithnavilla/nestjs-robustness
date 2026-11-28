import { Module } from '@nestjs/common';
import type { DynamicModule, Type } from '@nestjs/common';
import type { PricingStrategy } from '../pricing.js';
import { StrategyAdvancedController } from './strategy-advanced.controller.js';
import {
  PRICING_STRATEGIES,
  RegularAdvancedPricing,
  StrategyAdvancedService,
  VipAdvancedPricing,
} from './strategy-advanced.service.js';

@Module({})
export class StrategyAdvancedModule {
  static register(
    strategyTypes: readonly Type<PricingStrategy>[] = [
      RegularAdvancedPricing,
      VipAdvancedPricing,
    ],
  ): DynamicModule {
    return {
      module: StrategyAdvancedModule,
      controllers: [StrategyAdvancedController],
      providers: [
        ...strategyTypes,
        {
          provide: PRICING_STRATEGIES,
          useFactory: (...strategies: PricingStrategy[]) => strategies,
          inject: [...strategyTypes],
        },
        StrategyAdvancedService,
      ],
      exports: [StrategyAdvancedService],
    };
  }
}
