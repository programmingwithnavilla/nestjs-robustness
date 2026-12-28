import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseBoolPipe,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HandledExceptionError } from '../../common/resilience/exception-handling/exception-handling.error.js';
import { ExceptionHandler } from '../../common/resilience/exception-handling/exception-handling.js';

class SimulatedServiceFailure extends Error {}

@Controller('resilience/exception-handling')
export class ExceptionHandlingController {
  private readonly handler = new ExceptionHandler({
    classify: (error) =>
      error instanceof SimulatedServiceFailure
        ? {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Simulated dependency unavailable',
          }
        : undefined,
  });

  @Get()
  async execute(
    @Query('fail', new DefaultValuePipe(false), ParseBoolPipe) fail: unknown,
  ) {
    try {
      return await this.handler.execute(() => {
        if (fail === true) {
          throw new SimulatedServiceFailure('Simulated upstream failure');
        }
        return { status: 'ok' };
      });
    } catch (error) {
      if (error instanceof HandledExceptionError) {
        throw new ServiceUnavailableException(
          { code: error.code, message: error.message },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
