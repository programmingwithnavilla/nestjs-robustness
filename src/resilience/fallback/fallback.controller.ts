import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseBoolPipe,
  Query,
} from '@nestjs/common';
import { Fallback } from '../../common/resilience/fallback/fallback.js';

class SimulatedPrimaryFailure extends Error {}

@Controller('resilience/fallback')
export class FallbackController {
  private readonly fallback = new Fallback({
    shouldFallback: (error) => error instanceof SimulatedPrimaryFailure,
  });

  @Get()
  execute(
    @Query('fail', new DefaultValuePipe(false), ParseBoolPipe) fail: unknown,
  ) {
    return this.fallback.execute(
      () => {
        if (fail === true) {
          throw new SimulatedPrimaryFailure(
            'Simulated primary data source unavailable',
          );
        }
        return { source: 'primary', value: 'live data' };
      },
      () => ({ source: 'fallback', value: 'cached data' }),
    );
  }
}
