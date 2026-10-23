import { AlertChannel } from '../type/alert-channel.type.js';
import { AlertSender, AlertSenderFor } from '../type/alert-sender.type.js';
import { AlertStatus } from '../type/alert-status.type.js';

export class SmsSender implements AlertSender<AlertChannel.Sms> {
  readonly channel: AlertChannel.Sms;

  send(input: AlertSenderFor<AlertChannel.Sms>): AlertStatus {
    console.log('input: AlertSenderFor', input);
    return AlertStatus.Accepted;
  }
}
