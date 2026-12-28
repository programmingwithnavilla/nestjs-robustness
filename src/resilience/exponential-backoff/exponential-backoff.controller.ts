import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  Get,
  ParseEnumPipe,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ExponentialBackoff } from '../../common/resilience/exponential-backoff/exponential-backoff.js';

const jitterStrategies = {
  none: 'none',
  full: 'full',
  equal: 'equal',
} as const;

@Controller('resilience/exponential-backoff')
export class ExponentialBackoffController {
  @Get()
  calculate(
    @Query('attempts', new DefaultValuePipe(5), ParseIntPipe) attempts: unknown,
    @Query(
      'jitter',
      new DefaultValuePipe('full'),
      new ParseEnumPipe(jitterStrategies),
    )
    jitter: unknown,
  ) {
    if (
      typeof attempts !== 'number' ||
      !Number.isSafeInteger(attempts) ||
      attempts < 1 ||
      attempts > 10
    ) {
      throw new BadRequestException(
        'attempts must be an integer between 1 and 10',
      );
    }
    if (jitter !== 'none' && jitter !== 'full' && jitter !== 'equal') {
      throw new BadRequestException('jitter must be none, full, or equal');
    }

    const randomSample = 0.5;
    const backoff = new ExponentialBackoff({
      baseDelayMs: 100,
      maxDelayMs: 1000,
      jitter,
      random: () => randomSample,
    });

    const delaysMs = Array.from({ length: attempts }, (_, index) =>
      backoff.delayFor(index + 1),
    );
    return { jitter, randomSample, delaysMs };
  }
}
