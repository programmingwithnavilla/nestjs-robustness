import {
  BadRequestException,
  Controller,
  DefaultValuePipe,
  Get,
  HttpStatus,
  ParseBoolPipe,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { HealthCheck } from '../../common/resilience/health-check/health-check.js';

@Controller('resilience/health-check')
export class HealthCheckController {
  @Get()
  async check(
    @Query('scope') scope: unknown = 'readiness',
    @Query('dependencyHealthy', new DefaultValuePipe(true), ParseBoolPipe)
    dependencyHealthy: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (scope !== 'readiness' && scope !== 'liveness') {
      throw new BadRequestException('scope must be readiness or liveness');
    }

    const health = new HealthCheck([
      {
        name: 'process',
        scope: 'both',
        probe: () => true,
      },
      {
        name: 'dependency',
        scope: 'readiness',
        probe: () => dependencyHealthy === true,
      },
    ]);

    const report = await health.check(scope);
    response.status(
      report.status === 'healthy'
        ? HttpStatus.OK
        : HttpStatus.SERVICE_UNAVAILABLE,
    );
    return report;
  }
}
