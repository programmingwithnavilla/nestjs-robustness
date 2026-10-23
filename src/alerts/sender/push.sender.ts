import { AlertInput, AlertResult, AlertStatus } from '../type/alert.types.js';

export class PushSender {
  send(input: AlertInput): AlertResult {
    return {
      channel: 'push',
      recipient: input.recipient,
      status: AlertStatus.Accepted,
    };
  }
}
