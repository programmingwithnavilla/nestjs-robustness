import { AlertChannel } from './alert-channel.type.js';

export type EmailInput = Readonly<{
  channel: AlertChannel.Email;
  recipient: string;
  subject: string;
  message: string;
}>;
export type SmsInput = Readonly<{
  channel: AlertChannel.Sms;
  message: string;
  recipient: string;
}>;
export type PushInput = Readonly<{
  channel: AlertChannel.Push;
  recipient: string;
  title: string;
  message: string;
}>;

export type AlertInput = EmailInput | SmsInput | PushInput;
