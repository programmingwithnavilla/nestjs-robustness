import type { NotificationChannel } from './notification-channel.js';
import type { NotificationInput } from './notification-input.js';
import type { NotificationReceipt } from './notification-receipt.js';

export type NotificationInputFor<C extends NotificationChannel> = Extract<
  NotificationInput,
  { channel: C }
>;

export type SendContext = Readonly<{
  notificationId: string;
}>;

export interface NotificationSender<C extends NotificationChannel> {
  readonly channel: C;
  send(
    input: NotificationInputFor<C>,
    context: SendContext,
  ): Promise<NotificationReceipt>;
}
