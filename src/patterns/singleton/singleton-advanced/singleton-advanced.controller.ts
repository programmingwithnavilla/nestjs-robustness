import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Put,
} from '@nestjs/common';
import { CacheValueDto } from './cache-value.dto.js';
import { SINGLETON_CACHE } from './singleton-advanced.service.js';
import type { SingletonCache } from './singleton-advanced.service.js';

@Controller('patterns/singleton/advanced')
export class SingletonAdvancedController {
  constructor(
    @Inject(SINGLETON_CACHE) private readonly cache: SingletonCache,
  ) {}

  @Put(':key')
  set(@Param('key') key: string, @Body() dto: CacheValueDto) {
    this.cache.set(key, dto.value);
    return { key, value: dto.value, instanceId: this.cache.instanceId };
  }

  @Get(':key')
  get(@Param('key') key: string) {
    const value = this.cache.get(key);
    if (value === undefined) {
      throw new NotFoundException('Cache entry is missing or expired');
    }
    return { key, value, instanceId: this.cache.instanceId };
  }
}
