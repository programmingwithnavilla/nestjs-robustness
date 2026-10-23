import { NotificationChannel } from '../../domain/notification-channel.js';
import { SmsNotificationInput } from '../../domain/notification-input.js';
import { NotificationReceipt } from '../../domain/notification-receipt.js';
import {
  NotificationSender,
  SendContext,
} from '../../domain/notification-sender.js';
import { NotificationStatus } from '../../domain/notification-status.js';
import type { SmsGateway } from '../../ports/sms-gateway.js';

export class SmsSender implements NotificationSender<NotificationChannel.Sms> {
  channel: NotificationChannel.Sms;

  constructor(private readonly gateway: SmsGateway) {}

  async send(
    input: SmsNotificationInput,
    context: SendContext,
  ): Promise<NotificationReceipt> {
    const acceptance = await this.gateway.submit(input);

    return {
      channel: this.channel,
      notificationId: context.notificationId,
      status: NotificationStatus.Accepted,
      providerMessageId: acceptance.providerMessageId,
    };
  }
}
