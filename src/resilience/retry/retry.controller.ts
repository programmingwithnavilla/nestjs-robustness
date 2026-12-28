import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  GatewayTimeoutException,
  Get,
  ParseIntPipe,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RetryTimeoutError } from '../../common/resilience/retry/retry.error.js';
import { retry } from '../../common/resilience/retry/retry.js';

class SimulatedTransientFailure extends Error {}

@Controller('resilience/retry')
export class RetryController {
  @Get()
  async execute(
    @Query('failures', new DefaultValuePipe(2), ParseIntPipe) failures: unknown,
    @Query('maxAttempts', new DefaultValuePipe(3), ParseIntPipe)
    maxAttempts: unknown,
  ) {
    if (
      typeof failures !== 'number' ||
      !Number.isSafeInteger(failures) ||
      failures < 0 ||
      failures > 5
    ) {
      throw new BadRequestException(
        'failures must be an integer between 0 and 5',
      );
    }
    if (
      typeof maxAttempts !== 'number' ||
      !Number.isSafeInteger(maxAttempts) ||
      maxAttempts < 1 ||
      maxAttempts > 5
    ) {
      throw new BadRequestException(
        'maxAttempts must be an integer between 1 and 5',
      );
    }

    let attempts = 0;
    const retryDelaysMs: number[] = [];

    try {
      await retry(
        async () => {
          attempts += 1;
          if (attempts <= failures) {
            throw new SimulatedTransientFailure('Simulated transient failure');
          }
        },
        {
          maxAttempts,
          attemptTimeoutMs: 500,
          totalTimeoutMs: 1000,
          baseDelayMs: 5,
          maxDelayMs: 20,
          jitter: 'none',
          shouldRetry: (error) => error instanceof SimulatedTransientFailure,
          onRetry: ({ delayMs }) => {
            retryDelaysMs.push(delayMs);
          },
        },
      );
      return { status: 'succeeded', attempts, retryDelaysMs };
    } catch (error) {
      if (error instanceof SimulatedTransientFailure) {
        throw new ServiceUnavailableException(
          { message: 'Retry attempts exhausted', attempts, retryDelaysMs },
          { cause: error },
        );
      }
      if (error instanceof RetryTimeoutError) {
        throw new GatewayTimeoutException(
          { message: error.message, attempts, retryDelaysMs },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
