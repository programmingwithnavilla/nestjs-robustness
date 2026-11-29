import { Controller, Get, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CircuitBreakerService } from './circuit-breaker.service.js';
// import { CircuitBreakerService } from './circuit-breaker2.service.js';

@Controller('test-circuit')
export class CircuitBreakerController {
  private referenceSequence = 0;

  constructor(private readonly circuitBreakerService: CircuitBreakerService) {}
  @Get()
  getUser(@Res({ passthrough: true }) response: Response) {
    return this.runWithRequestSignal(response, (referenceId, signal) =>
      this.circuitBreakerService.getUsers(referenceId, signal),
    );
  }

  @Post('simulation/recover')
  recoverSimulation() {
    this.circuitBreakerService.setSimulatedFailure(false);

    return { simulatedFailure: false };
  }

  @Get('bulkhead-demo')
  bulkheadDemo(@Res({ passthrough: true }) response: Response) {
    return this.runWithRequestSignal(response, (referenceId, signal) =>
      this.circuitBreakerService.bulkheadDemo(referenceId, signal),
    );
  }

  private async runWithRequestSignal<T>(
    response: Response,
    operation: (referenceId: string, signal: AbortSignal) => Promise<T>,
  ): Promise<T | undefined> {
    const referenceId = this.createReferenceId(response);
    const controller = new AbortController();
    const onClose = (): void => {
      if (!response.writableEnded) {
        controller.abort(
          new DOMException('HTTP client disconnected', 'AbortError'),
        );
      }
    };

    response.once('close', onClose);

    try {
      if (response.destroyed) onClose();
      return await operation(referenceId, controller.signal);
    } catch (error) {
      if (
        response.destroyed &&
        controller.signal.aborted &&
        error === controller.signal.reason
      ) {
        // The client has gone away; there is no HTTP response left to send.
        return undefined;
      }
      throw error;
    } finally {
      response.off('close', onClose);
    }
  }

  private createReferenceId(response: Response): string {
    const referenceId = `REQ-${String(++this.referenceSequence).padStart(4, '0')}`;
    response.setHeader('X-Request-Id', referenceId);
    return referenceId;
  }
}
