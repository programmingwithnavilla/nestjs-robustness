import { Controller, Get } from '@nestjs/common';
import { BackpressureRejectedError } from '../../common/resilience/backpressure/backpressure.error.js';
import { Backpressure } from '../../common/resilience/backpressure/backpressure.js';

@Controller('resilience/backpressure')
export class BackpressureController {
  @Get()
  async demo() {
    const buffer = new Backpressure<string>({
      capacity: 1,
      maxPendingProducers: 1,
    });

    try {
      await buffer.enqueue('first');
      const waitingProducer = buffer.enqueue('second');
      const whileWaiting = buffer.snapshot;
      const overflow = buffer.enqueue('third').then(
        () => ({ status: 'accepted' }),
        (error: unknown) => {
          if (error instanceof BackpressureRejectedError) {
            return { status: 'rejected', participant: error.participant };
          }
          throw error;
        },
      );

      const [, overflowOutcome, first] = await Promise.all([
        waitingProducer,
        overflow,
        buffer.dequeue(),
      ]);
      const afterHandoff = buffer.snapshot;

      buffer.close();
      const second = await buffer.dequeue();

      return {
        whileWaiting,
        afterHandoff,
        overflowOutcome,
        consumed: [first, second],
        finalState: buffer.snapshot,
      };
    } finally {
      buffer.close();
    }
  }
}
