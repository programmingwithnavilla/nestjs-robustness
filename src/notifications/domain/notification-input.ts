import { NotificationChannel } from './notification-channel.js';

export type EmailNotificationInput = Readonly<{
  channel: NotificationChannel.Email;
  recipient: string;
  subject: string;
  message: string;
}>;

export type SmsNotificationInput = Readonly<{
  channel: NotificationChannel.Sms;
  recipient: string;
  message: string;
}>;

export type PushNotificationInput = Readonly<{
  channel: NotificationChannel.Push;
  recipient: string;
  title: string;
  message: string;
}>;

export type NotificationInput =
  EmailNotificationInput | SmsNotificationInput | PushNotificationInput;
