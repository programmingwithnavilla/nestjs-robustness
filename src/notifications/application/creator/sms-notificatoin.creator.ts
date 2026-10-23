import { NotificationChannel } from '../../domain/notification-channel.js';
import { NotificationSender } from '../../domain/notification-sender.js';
import { SmsGateway } from '../../ports/sms-gateway.js';
import { SmsSender } from '../sender/sms.sender.js';
import { NotificationCreator } from './notification.creator.js';

export class SmsNotificationCreator extends NotificationCreator<NotificationChannel.Sms> {
  constructor(private readonly gateway: SmsGateway) {
    super();
  }
  protected createSender(): NotificationSender<NotificationChannel.Sms> {
    return new SmsSender(this.gateway);
  }
}
