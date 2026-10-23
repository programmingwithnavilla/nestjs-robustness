import { NotificationChannel } from '../../domain/notification-channel.js';
import { NotificationReceipt } from '../../domain/notification-receipt.js';
import {
  NotificationInputFor,
  NotificationSender,
  SendContext,
} from '../../domain/notification-sender.js';

export abstract class NotificationCreator<C extends NotificationChannel> {
  protected abstract createSender(): NotificationSender<C>;

  async send(
    input: NotificationInputFor<C>,
    context: SendContext,
  ): Promise<NotificationReceipt> {
    const sender = this.createSender();

    const receipt = await sender.send(input, context);

    return receipt;
  }
}
