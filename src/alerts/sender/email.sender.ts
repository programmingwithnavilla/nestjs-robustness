import { AlertChannel } from '../type/alert-channel.type.js';
import { AlertSenderFor, AlertSender } from '../type/alert-sender.type.js';
import { AlertStatus } from '../type/alert-status.type.js';

export class EmailSender implements AlertSender<AlertChannel.Email> {
  readonly channel: AlertChannel.Email;

  send(input: AlertSenderFor<AlertChannel.Email>): AlertStatus {
    console.log('input', input);
    return AlertStatus.Accepted;
  }
}
