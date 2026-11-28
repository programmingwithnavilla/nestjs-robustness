import { Module } from '@nestjs/common';
import { SingletonBasicModule } from './singleton/singleton-basic/singleton-basic.module.js';
import { SingletonMediumModule } from './singleton/singleton-medium/singleton-medium.module.js';
import { SingletonAdvancedModule } from './singleton/singleton-advanced/singleton-advanced.module.js';
import { StrategyBasicModule } from './strategy/strategy-basic/strategy-basic.module.js';
import { StrategyMediumModule } from './strategy/strategy-medium/strategy-medium.module.js';
import { StrategyAdvancedModule } from './strategy/strategy-advanced/strategy-advanced.module.js';

@Module({
  imports: [
    SingletonBasicModule,
    SingletonMediumModule,
    SingletonAdvancedModule.register({ ttlMs: 60_000 }),
    StrategyBasicModule,
    StrategyMediumModule,
    StrategyAdvancedModule.register(),
  ],
})
export class PatternsModule {}
