import { NotificationChannel } from './notification-channel.js';
import { NotificationStatus } from './notification-status.js';

export type NotificationReceipt = Readonly<{
  notificationId: string;
  providerMessageId: string;
  channel: NotificationChannel;
  status: NotificationStatus.Accepted;
}>;
