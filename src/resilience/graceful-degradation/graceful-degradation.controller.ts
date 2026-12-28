import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseEnumPipe,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GracefulDegradationExhaustedError } from '../../common/resilience/graceful-degradation/graceful-degradation.error.js';
import { GracefulDegradation } from '../../common/resilience/graceful-degradation/graceful-degradation.js';
import type { DegradationAttempt } from '../../common/resilience/graceful-degradation/graceful-degradation.type.js';

enum DegradationMode {
  Full = 'full',
  Reduced = 'reduced',
  Minimal = 'minimal',
  Unavailable = 'unavailable',
}

interface ProductCatalog {
  readonly products: readonly string[];
  readonly recommendations?: readonly string[];
  readonly stock?: Readonly<Record<string, number>>;
}

class SimulatedServiceUnavailableError extends Error {}

@Controller('resilience/graceful-degradation')
export class GracefulDegradationController {
  private readonly degradation = new GracefulDegradation({
    shouldDegrade: (error) => error instanceof SimulatedServiceUnavailableError,
  });

  @Get()
  async getCatalog(
    @Query(
      'mode',
      new DefaultValuePipe(DegradationMode.Full),
      new ParseEnumPipe(DegradationMode),
    )
    mode: unknown,
  ) {
    try {
      const result = await this.degradation.execute<ProductCatalog>([
        {
          name: 'full',
          isAvailable: () => mode !== DegradationMode.Reduced,
          operation: () => {
            if (mode !== DegradationMode.Full) {
              throw new SimulatedServiceUnavailableError(
                'Live catalog is unavailable',
              );
            }
            return {
              products: ['Notebook', 'Pencil'],
              recommendations: ['Eraser'],
              stock: { Notebook: 8, Pencil: 20 },
            };
          },
        },
        {
          name: 'reduced',
          isAvailable: () => mode !== DegradationMode.Minimal,
          operation: () => {
            if (mode === DegradationMode.Unavailable) {
              throw new SimulatedServiceUnavailableError(
                'Cached catalog is unavailable',
              );
            }
            return { products: ['Notebook', 'Pencil'] };
          },
        },
        {
          name: 'minimal',
          isAvailable: () => mode !== DegradationMode.Unavailable,
          operation: () => ({ products: ['Notebook'] }),
        },
      ]);

      return {
        ...result,
        previousAttempts: this.describeAttempts(result.previousAttempts),
      };
    } catch (error) {
      if (error instanceof GracefulDegradationExhaustedError) {
        throw new ServiceUnavailableException({
          statusCode: 503,
          message: error.message,
          previousAttempts: this.describeAttempts(error.attempts),
        });
      }
      throw error;
    }
  }

  private describeAttempts(attempts: readonly DegradationAttempt[]) {
    return attempts.map((attempt) =>
      attempt.outcome === 'failed'
        ? {
            ...attempt,
            error:
              attempt.error instanceof Error
                ? attempt.error.message
                : String(attempt.error),
          }
        : attempt,
    );
  }
}
