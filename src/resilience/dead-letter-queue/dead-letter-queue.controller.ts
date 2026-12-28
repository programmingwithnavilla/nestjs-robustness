import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  DeadLetterBusyError,
  DeadLetterNotFoundError,
  DeadLetterQueueCapacityError,
} from '../../common/resilience/dead-letter-queue/dead-letter-queue.error.js';
import { DeadLetterQueue } from '../../common/resilience/dead-letter-queue/dead-letter-queue.js';
import type { DeadLetter } from '../../common/resilience/dead-letter-queue/dead-letter-queue.type.js';

class SimulatedDeliveryError extends Error {}

@Controller('resilience/dead-letter-queue')
export class DeadLetterQueueController {
  private readonly queue = new DeadLetterQueue<string>({
    maxEntries: 100,
    retentionMs: 5 * 60_000,
  });

  @Get()
  list() {
    return {
      entries: this.queue.list().map((letter) => this.toResponse(letter)),
    };
  }

  @Post()
  capture(@Body('message') message: unknown) {
    if (
      typeof message !== 'string' ||
      message.trim().length === 0 ||
      message.length > 128
    ) {
      throw new BadRequestException(
        'message must be a non-empty string of at most 128 characters',
      );
    }

    try {
      const letter = this.queue.capture(
        message,
        new SimulatedDeliveryError('Simulated delivery failed'),
      );
      return this.toResponse(letter);
    } catch (error) {
      if (error instanceof DeadLetterQueueCapacityError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }

  @Get(':id')
  get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const letter = this.queue.get(id);
    if (!letter) {
      throw new NotFoundException('Dead letter was not found');
    }
    return this.toResponse(letter);
  }

  @Post(':id/redrive')
  @HttpCode(200)
  async redrive(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('fail', new DefaultValuePipe(false), ParseBoolPipe) fail: unknown,
  ) {
    try {
      return await this.queue.redrive(id, (message, letter) => {
        if (fail === true) {
          throw new SimulatedDeliveryError('Simulated redrive failed');
        }
        return {
          id,
          message,
          redriveAttempts: letter.redriveAttempts,
          status: 'redriven',
        };
      });
    } catch (error) {
      if (error instanceof DeadLetterNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof DeadLetterBusyError) {
        throw new ConflictException(error.message);
      }
      if (error instanceof SimulatedDeliveryError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }

  private toResponse(letter: DeadLetter<string>) {
    return {
      id: letter.id,
      message: letter.message,
      deliveryAttempts: letter.deliveryAttempts,
      redriveAttempts: letter.redriveAttempts,
      originalError: this.describeError(letter.originalError),
      lastError: this.describeError(letter.lastError),
    };
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
