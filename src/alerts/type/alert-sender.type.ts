import { AlertChannel } from './alert-channel.type.js';
import { AlertStatus } from './alert-status.type.js';
import { AlertInput } from './alert.types.js';

export type AlertSenderFor<C extends AlertChannel> = Extract<
  AlertInput,
  { channel: C }
>;

export interface AlertSender<C extends AlertChannel> {
  readonly channel: C;
  send(input: AlertSenderFor<C>): AlertStatus;
}
