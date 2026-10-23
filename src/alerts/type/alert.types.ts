export type AlertChannel = 'email' | 'sms' | 'push';

export enum AlertStatus {
  Accepted = 'accepted',
  Rejected = 'rejected',
  Delivered = 'delivered',
}

export interface AlertInput {
  channel: AlertChannel;
  recipient: string;
  message: string;
}

export interface AlertResult {
  channel: AlertChannel;
  recipient: string;
  status: AlertStatus.Accepted;
}
