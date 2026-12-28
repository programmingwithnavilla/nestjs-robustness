import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  IdempotencyCapacityError,
  IdempotencyConflictError,
} from '../../common/resilience/idempotency/idempotency.error.js';
import { Idempotency } from '../../common/resilience/idempotency/idempotency.js';

interface OperationResult {
  readonly operationId: number;
  readonly value: string;
}

@Controller('resilience/idempotency')
export class IdempotencyController {
  private readonly idempotency = new Idempotency<OperationResult>({
    ttlMs: 60_000,
    maxEntries: 100,
  });
  private executedOperations = 0;

  @Get()
  getStats() {
    return { executedOperations: this.executedOperations };
  }

  @Post()
  @HttpCode(200)
  async execute(
    @Headers('idempotency-key') key: unknown,
    @Body('value') value: unknown,
  ): Promise<OperationResult> {
    if (typeof key !== 'string' || !/^[a-zA-Z0-9._:-]{1,128}$/.test(key)) {
      throw new BadRequestException(
        'Idempotency-Key must contain 1-128 letters, digits, or ._:-',
      );
    }
    if (
      typeof value !== 'string' ||
      value.trim().length === 0 ||
      value.length > 128
    ) {
      throw new BadRequestException(
        'value must be a non-empty string of at most 128 characters',
      );
    }

    try {
      return await this.idempotency.execute(key, value, async () => {
        const operationId = ++this.executedOperations;
        await sleep(20);
        return { operationId, value };
      });
    } catch (error) {
      if (error instanceof IdempotencyConflictError) {
        throw new ConflictException(error.message);
      }
      if (error instanceof IdempotencyCapacityError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }
}
