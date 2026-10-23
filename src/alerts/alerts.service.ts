import { BadRequestException, Injectable } from '@nestjs/common';
import { AlertInput, AlertResult } from './type/alert.types.js';
import { EmailSender } from './sender/email.sender.js';
import { SmsSender } from './sender/sms.sender.js';
import { PushSender } from './sender/push.sender.js';

@Injectable()
export class AlertsService {
  sendAlert(input: AlertInput): AlertResult {
    let sender;
    switch (input.channel) {
      case 'email':
        sender = new EmailSender();
        return sender.send(input);
      case 'sms':
        sender = new SmsSender();
        return sender.send(input);
      case 'push':
        sender = new PushSender();
        return sender.send(input);

      default:
        throw new BadRequestException('channel must be email, sms or push');
    }
  }
}
