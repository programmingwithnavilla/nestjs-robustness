import { BadRequestException, Injectable } from '@nestjs/common';
import { AlertInput } from './type/alert.types.js';
import { EmailSender } from './sender/email.sender.js';
import { SmsSender } from './sender/sms.sender.js';
import { PushSender } from './sender/push.sender.js';
import { AlertStatus } from './type/alert-status.type.js';
import { AlertChannel } from './type/alert-channel.type.js';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class AlertsService {
  sendAlert(input: AlertInput): AlertStatus {
    switch (input.channel) {
      case AlertChannel.Email:
        return new EmailSender().send(input);
      case AlertChannel.Sms:
        return new SmsSender().send(input);
      case AlertChannel.Push:
        return new PushSender().send(input);

      default:
        throw new BadRequestException('channel must be email, sms or push');
    }
  }

  @OnEvent('auth.user.signed-up')
  alertAfterSignup(event: { userId: string }) {
    console.log(`[Logger] signup completed for user in alert ${event.userId}`);
  }
}
