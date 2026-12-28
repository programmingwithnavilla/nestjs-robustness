import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  Get,
  HttpException,
  HttpStatus,
  ParseIntPipe,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { RateLimitRejectedError } from '../../common/resilience/rate-limiting/rate-limiting.error.js';
import { RateLimiter } from '../../common/resilience/rate-limiting/rate-limiting.js';

@Controller('resilience/rate-limiting')
export class RateLimitingController {
  private readonly capacity = 3;
  private readonly limiter = new RateLimiter({
    capacity: this.capacity,
    refillTokensPerSecond: 1,
  });

  @Get()
  async acquire(
    @Query('cost', new DefaultValuePipe(1), ParseIntPipe) cost: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (
      typeof cost !== 'number' ||
      !Number.isSafeInteger(cost) ||
      cost < 1 ||
      cost > this.capacity
    ) {
      throw new BadRequestException(
        `cost must be an integer between 1 and ${this.capacity}`,
      );
    }

    try {
      return await this.limiter.execute(() => ({ accepted: true, cost }), cost);
    } catch (error) {
      if (error instanceof RateLimitRejectedError) {
        response.setHeader('Retry-After', Math.ceil(error.retryAfterMs / 1000));
        throw new HttpException(
          { message: error.message, retryAfterMs: error.retryAfterMs },
          HttpStatus.TOO_MANY_REQUESTS,
          { cause: error },
        );
      }
      throw error;
    }
  }
}
