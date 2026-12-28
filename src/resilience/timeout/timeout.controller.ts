import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  GatewayTimeoutException,
  Get,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { TimeoutError } from '../../common/resilience/timeout/timeout.error.js';
import { withTimeout } from '../../common/resilience/timeout/timeout.js';

@Controller('resilience/timeout')
export class TimeoutController {
  @Get()
  async execute(
    @Query('delayMs', new DefaultValuePipe(10), ParseIntPipe) delayMs: unknown,
    @Query('timeoutMs', new DefaultValuePipe(250), ParseIntPipe)
    timeoutMs: unknown,
  ) {
    if (
      typeof delayMs !== 'number' ||
      !Number.isSafeInteger(delayMs) ||
      delayMs < 0 ||
      delayMs > 1000
    ) {
      throw new BadRequestException(
        'delayMs must be an integer between 0 and 1000',
      );
    }
    if (
      typeof timeoutMs !== 'number' ||
      !Number.isSafeInteger(timeoutMs) ||
      timeoutMs < 1 ||
      timeoutMs > 1000
    ) {
      throw new BadRequestException(
        'timeoutMs must be an integer between 1 and 1000',
      );
    }

    try {
      return await withTimeout(
        async (signal) => {
          await sleep(delayMs, undefined, { signal });
          return { status: 'completed', delayMs, timeoutMs };
        },
        { timeoutMs },
      );
    } catch (error) {
      if (error instanceof TimeoutError) {
        throw new GatewayTimeoutException(
          { message: error.message, timeoutMs: error.timeoutMs },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
