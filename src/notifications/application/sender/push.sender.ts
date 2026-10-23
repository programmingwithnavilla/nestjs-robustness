import { NotificationChannel } from '../../domain/notification-channel.js';
import { PushNotificationInput } from '../../domain/notification-input.js';
import { NotificationReceipt } from '../../domain/notification-receipt.js';
import {
  NotificationSender,
  SendContext,
} from '../../domain/notification-sender.js';
import { NotificationStatus } from '../../domain/notification-status.js';
import { PushGateway } from '../../ports/push-gateway.js';

export class PushSender implements NotificationSender<NotificationChannel.Push> {
  channel: NotificationChannel.Push;

  constructor(private readonly gateway: PushGateway) {}
  async send(
    input: PushNotificationInput,
    context: SendContext,
  ): Promise<Readonly<NotificationReceipt>> {
    const acceptance = await this.gateway.submit(input);

    return {
      channel: this.channel,
      notificationId: context.notificationId,
      providerMessageId: acceptance.providerMessageId,
      status: NotificationStatus.Accepted,
    };
  }
}
