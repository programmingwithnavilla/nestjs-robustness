import { NotificationChannel } from '../../domain/notification-channel.js';
import { NotificationSender } from '../../domain/notification-sender.js';
import { EmailGateway } from '../../ports/email-gateway.js';
import { EmailSender } from '../sender/email.sender.js';
import { NotificationCreator } from './notification.creator.js';

export class EmailNotificationCreator extends NotificationCreator<NotificationChannel.Email> {
  constructor(private readonly gateway: EmailGateway) {
    super();
  }
  protected override createSender(): NotificationSender<NotificationChannel.Email> {
    return new EmailSender(this.gateway);
  }
}
