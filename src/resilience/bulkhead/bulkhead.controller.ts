import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseBoolPipe,
  Query,
} from '@nestjs/common';
import {
  BulkheadQueueTimeoutError,
  BulkheadRejectedError,
} from '../../common/resilience/bulkhead/bulkhead.error.js';
import { Bulkhead } from '../../common/resilience/bulkhead/bulkhead.js';
import type { BulkheadEvent } from '../../common/resilience/bulkhead/bulkhead.type.js';

@Controller('resilience/bulkhead')
export class BulkheadController {
  @Get()
  async demo(
    @Query('queueTimeout', new DefaultValuePipe(false), ParseBoolPipe)
    queueTimeout: unknown,
  ) {
    const events: Array<BulkheadEvent & { id: string }> = [];
    const waitForTimeout = queueTimeout === true;
    const bulkhead = new Bulkhead(1, 1, waitForTimeout ? 50 : 2_000);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const execute = (id: string, operation: () => Promise<void>) =>
      bulkhead
        .execute(operation, (event) => events.push({ id, ...event }), id)
        .then(
          () => ({ id, status: 'completed' }),
          (error: unknown) => {
            if (error instanceof BulkheadRejectedError) {
              return { id, status: 'rejected', reason: 'capacity' };
            }
            if (error instanceof BulkheadQueueTimeoutError) {
              return { id, status: 'timed-out', timeoutMs: error.timeoutMS };
            }
            throw error;
          },
        );

    const first = execute('first', () => gate);
    const second = execute('second', () => Promise.resolve());
    const third = execute('third', () => Promise.resolve());

    const queued = waitForTimeout ? second.finally(release) : second;
    if (!waitForTimeout) {
      release();
    }

    return {
      results: await Promise.all([first, queued, third]),
      events,
    };
  }
}
