import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { AlertsService } from './alerts.service.js';
import { CreateAlertDto } from './dto/create-alert.dto.js';
import { AlertStatus } from './type/alert-status.type.js';
import { AlertInput } from './type/alert.types.js';
import { AlertChannel } from './type/alert-channel.type.js';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly service: AlertsService) {}
  @Post()
  createAlert(@Body() dto: CreateAlertDto): AlertStatus {
    const input = this.toAlertInput(dto);

    return this.service.sendAlert(input);
  }

  private toAlertInput(dto: CreateAlertDto): AlertInput {
    const common = {
      recipient: dto.recipient,
      message: dto.message,
    };

    switch (dto.channel) {
      case AlertChannel.Email: {
        if (typeof dto.subject !== 'string') {
          throw new BadRequestException('subject is required for email');
        }

        return {
          ...common,
          channel: AlertChannel.Email,
          subject: dto.subject,
        };
      }

      case AlertChannel.Sms:
        return {
          ...common,
          channel: AlertChannel.Sms,
        };

      case AlertChannel.Push: {
        if (typeof dto.title !== 'string') {
          throw new BadRequestException('title is required for push');
        }

        return {
          ...common,
          channel: AlertChannel.Push,
          title: dto.title,
        };
      }

      default:
        throw new BadRequestException('Unsupported alert channel');
    }
  }
}
