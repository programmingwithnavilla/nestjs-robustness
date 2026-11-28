import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { SingletonAdvancedController } from './singleton-advanced.controller.js';
import {
  SINGLETON_CACHE,
  SINGLETON_CACHE_OPTIONS,
  SingletonAdvancedCache,
} from './singleton-advanced.service.js';
import type { SingletonCacheOptions } from './singleton-advanced.service.js';

@Module({})
export class SingletonAdvancedModule {
  static register(
    options: SingletonCacheOptions = { ttlMs: 60_000 },
  ): DynamicModule {
    if (!Number.isSafeInteger(options.ttlMs) || options.ttlMs <= 0) {
      throw new RangeError('ttlMs must be a positive safe integer');
    }
    return {
      module: SingletonAdvancedModule,
      controllers: [SingletonAdvancedController],
      providers: [
        {
          provide: SINGLETON_CACHE_OPTIONS,
          useValue: Object.freeze({ ...options }),
        },
        SingletonAdvancedCache,
        // The token and class resolve to the same cache, rather than two copies.
        { provide: SINGLETON_CACHE, useExisting: SingletonAdvancedCache },
      ],
      exports: [SingletonAdvancedCache, SINGLETON_CACHE],
    };
  }
}
