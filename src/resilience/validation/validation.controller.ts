import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ValidationError } from '../../common/resilience/validation/validation.error.js';
import { Validation } from '../../common/resilience/validation/validation.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Controller('resilience/validation')
export class ValidationController {
  private readonly validation = new Validation<unknown>([
    (value) =>
      !isRecord(value)
        ? {
            path: '',
            code: 'object_required',
            message: 'A JSON object is required',
          }
        : undefined,
    (value) =>
      isRecord(value) &&
      (typeof value.name !== 'string' ||
        value.name.trim().length === 0 ||
        value.name.length > 80)
        ? {
            path: 'name',
            code: 'invalid_name',
            message: 'Name must contain 1 to 80 characters',
          }
        : undefined,
    (value) =>
      isRecord(value) &&
      (typeof value.age !== 'number' ||
        !Number.isInteger(value.age) ||
        value.age < 18 ||
        value.age > 120)
        ? {
            path: 'age',
            code: 'invalid_age',
            message: 'Age must be an integer between 18 and 120',
          }
        : undefined,
  ]);

  @Post()
  @HttpCode(HttpStatus.OK)
  validate(@Body() input: unknown) {
    try {
      this.validation.validate(input);
      return { valid: true };
    } catch (error) {
      if (error instanceof ValidationError) {
        throw new BadRequestException(
          { message: error.message, violations: error.violations },
          { cause: error },
        );
      }
      throw error;
    }
  }
}
