import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { LogisticsService } from './logistics.service.js';
import type { DeliveryResult } from './logistics.type.js';
import { CreateDeliveryDto } from './dto/create-delivery.dto.js';

@Controller('logistics')
export class LogisticsController {
  constructor(private readonly logisticsService: LogisticsService) {}
  @Post('deliveries')
  createDelivery(@Body() dto: CreateDeliveryDto): DeliveryResult {
    return this.logisticsService.createDelivery(dto);
  }

  @Post('deliveriesv2')
  createDeliveryV2(@Body() dto: CreateDeliveryDto): DeliveryResult {
    return this.logisticsService.createDeliveryV2(dto);
  }
}
