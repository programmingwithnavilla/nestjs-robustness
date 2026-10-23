import { AlertInput, AlertResult, AlertStatus } from '../type/alert.types.js';

export class SmsSender {
  send(input: AlertInput): AlertResult {
    return {
      channel: 'sms',
      recipient: input.recipient,
      status: AlertStatus.Accepted,
    };
  }
}
