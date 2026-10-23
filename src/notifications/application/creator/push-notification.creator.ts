import { NotificationChannel } from '../../domain/notification-channel.js';
import { NotificationSender } from '../../domain/notification-sender.js';
import { PushGateway } from '../../ports/push-gateway.js';
import { PushSender } from '../sender/push.sender.js';
import { NotificationCreator } from './notification.creator.js';

export class PushNotificationCreator extends NotificationCreator<NotificationChannel.Push> {
  constructor(private readonly gateway: PushGateway) {
    super();
  }
  protected override createSender(): NotificationSender<NotificationChannel.Push> {
    return new PushSender(this.gateway);
  }
}
