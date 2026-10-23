import { AlertChannel } from '../type/alert-channel.type.js';
import { AlertSender, AlertSenderFor } from '../type/alert-sender.type.js';
import { AlertStatus } from '../type/alert-status.type.js';

export class PushSender implements AlertSender<AlertChannel.Push> {
  readonly channel: AlertChannel.Push;

  send(input: AlertSenderFor<AlertChannel.Push>): AlertStatus {
    return AlertStatus.Accepted;
  }
}
