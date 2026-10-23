import { Body, Controller, Post } from '@nestjs/common';
import { AlertsService } from './alerts.service.js';
import { CreateAlertDto } from './dto/create-alert.dto.js';
import type { AlertResult } from './type/alert.types.js';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly service: AlertsService) {}
  @Post()
  createAlert(@Body() dto: CreateAlertDto): AlertResult {
    return this.service.sendAlert(dto);
  }
}
