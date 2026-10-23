import { AlertChannel } from './alert-channel.type.js';
import { AlertStatus } from './alert-status.type.js';

export interface AlertResult {
  channel: AlertChannel;
  recipient: string;
  status: AlertStatus.Accepted;
}
