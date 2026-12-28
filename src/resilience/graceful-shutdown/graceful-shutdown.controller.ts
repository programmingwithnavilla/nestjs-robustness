import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseBoolPipe,
  Query,
} from '@nestjs/common';
import {
  GracefulShutdownRejectedError,
  GracefulShutdownTimeoutError,
} from '../../common/resilience/graceful-shutdown/graceful-shutdown.error.js';
import { GracefulShutdown } from '../../common/resilience/graceful-shutdown/graceful-shutdown.js';

@Controller('resilience/graceful-shutdown')
export class GracefulShutdownController {
  @Get()
  async demo(
    @Query('forceTimeout', new DefaultValuePipe(false), ParseBoolPipe)
    forceTimeout: unknown,
  ) {
    const events: string[] = [];
    const forced = forceTimeout === true;
    const shutdown = new GracefulShutdown({
      drainTimeoutMs: forced ? 50 : 2_000,
      cleanup: () => {
        events.push('cleanup');
      },
    });

    let finishWork!: () => void;
    const workGate = new Promise<void>((resolve) => {
      finishWork = resolve;
    });

    const work = shutdown
      .execute(async (signal) => {
        events.push('work-started');
        if (forced) {
          await new Promise<void>((_, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), {
              once: true,
            });
          });
        } else {
          await workGate;
        }
        events.push('work-completed');
        return 'completed';
      })
      .catch((error: unknown) => {
        if (error instanceof GracefulShutdownTimeoutError) {
          events.push('work-aborted');
          return 'aborted';
        }
        throw error;
      });

    const closing = shutdown.shutdown().then(
      () => ({ status: 'completed' }),
      (error: unknown) => {
        if (error instanceof GracefulShutdownTimeoutError) {
          return { status: 'timed-out', activeCount: error.activeCount };
        }
        throw error;
      },
    );
    const duringDrain = shutdown.snapshot;
    const lateAdmission = shutdown
      .execute(() => 'accepted')
      .catch((error: unknown) => {
        if (error instanceof GracefulShutdownRejectedError) {
          return 'rejected';
        }
        throw error;
      });

    finishWork();
    const [workOutcome, shutdownOutcome, admissionOutcome] = await Promise.all([
      work,
      closing,
      lateAdmission,
    ]);

    return {
      duringDrain,
      workOutcome,
      shutdownOutcome,
      admissionOutcome,
      events,
      finalState: shutdown.snapshot,
    };
  }
}
