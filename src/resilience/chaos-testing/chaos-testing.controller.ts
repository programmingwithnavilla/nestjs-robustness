import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseEnumPipe,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ChaosInjectedError } from '../../common/resilience/chaos-testing/chaos-testing.error.js';
import { ChaosTesting } from '../../common/resilience/chaos-testing/chaos-testing.js';
import type { ChaosRule } from '../../common/resilience/chaos-testing/chaos-testing.type.js';

enum ChaosMode {
  None = 'none',
  Failure = 'failure',
  Latency = 'latency',
}

enum ChaosScope {
  Demo = 'demo',
  Unaffected = 'unaffected',
}

@Controller('resilience/chaos-testing')
export class ChaosTestingController {
  @Get()
  async execute(
    @Query(
      'fault',
      new DefaultValuePipe(ChaosMode.None),
      new ParseEnumPipe(ChaosMode),
    )
    rawFault: unknown,
    @Query(
      'scope',
      new DefaultValuePipe(ChaosScope.Demo),
      new ParseEnumPipe(ChaosScope),
    )
    rawScope: unknown,
  ) {
    const fault = rawFault as ChaosMode;
    const scope = rawScope as ChaosScope;
    const rules: ChaosRule[] = [];
    if (fault !== ChaosMode.None) {
      rules.push({
        scope: ChaosScope.Demo,
        probability: 1,
        fault:
          fault === ChaosMode.Failure
            ? { type: 'failure' }
            : { type: 'latency', delayMs: 100 },
      });
    }

    const chaos = new ChaosTesting({
      enabled: fault !== ChaosMode.None,
      rules,
    });
    const startedAt = performance.now();

    try {
      const result = await chaos.execute(scope, () => 'ok');
      return {
        scope,
        fault,
        result,
        elapsedMs: Math.round(performance.now() - startedAt),
      };
    } catch (error) {
      if (error instanceof ChaosInjectedError) {
        throw new ServiceUnavailableException({
          statusCode: 503,
          message: error.message,
          scope,
          fault,
        });
      }
      throw error;
    }
  }
}
