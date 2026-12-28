import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseBoolPipe,
  Query,
} from '@nestjs/common';
import { LoadSheddingRejectedError } from '../../common/resilience/load-shedding/load-shedding.error.js';
import { LoadShedding } from '../../common/resilience/load-shedding/load-shedding.js';
import type { LoadPriority } from '../../common/resilience/load-shedding/load-shedding.type.js';

@Controller('resilience/load-shedding')
export class LoadSheddingController {
  @Get()
  async demo(
    @Query('shedNormal', new DefaultValuePipe(false), ParseBoolPipe)
    shedNormal: unknown,
  ) {
    const shedding = new LoadShedding({
      maxConcurrency: 2,
      reservedForCritical: 1,
      shouldShed: ({ priority }) =>
        shedNormal === true && priority === 'normal',
    });

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const attempt = (id: string, priority: LoadPriority) =>
      shedding
        .execute(() => gate, priority)
        .then(
          () => ({ id, priority, status: 'completed' }),
          (error: unknown) => {
            if (error instanceof LoadSheddingRejectedError) {
              return { id, priority, status: 'rejected', reason: error.reason };
            }
            throw error;
          },
        );

    const tasks = [
      attempt('normal-1', 'normal'),
      attempt('normal-2', 'normal'),
      attempt('critical-1', 'critical'),
      attempt('critical-2', 'critical'),
    ];
    const underLoad = shedding.snapshot;
    release();

    return {
      underLoad,
      results: await Promise.all(tasks),
      finalState: shedding.snapshot,
    };
  }
}
