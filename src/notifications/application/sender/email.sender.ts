import { NotificationChannel } from '../../domain/notification-channel.js';
import { EmailNotificationInput } from '../../domain/notification-input.js';
import { NotificationReceipt } from '../../domain/notification-receipt.js';
import {
  NotificationSender,
  SendContext,
} from '../../domain/notification-sender.js';
import { NotificationStatus } from '../../domain/notification-status.js';
import { EmailGateway } from '../../ports/email-gateway.js';

export class EmailSender implements NotificationSender<NotificationChannel.Email> {
  readonly channel: NotificationChannel.Email;

  constructor(private readonly gateway: EmailGateway) {}

  async send(
    input: EmailNotificationInput,
    context: SendContext,
  ): Promise<NotificationReceipt> {
    const acceptance = await this.gateway.submit({
      recipient: input.recipient,
      message: input.message,
      subject: input.subject,
    });

    return {
      notificationId: context.notificationId,
      providerMessageId: acceptance.providerMessageId,
      channel: this.channel,
      status: NotificationStatus.Accepted,
    };
  }
}
