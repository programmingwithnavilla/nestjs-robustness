import { AlertInput, AlertResult, AlertStatus } from '../type/alert.types.js';

export class EmailSender {
  send(input: AlertInput): AlertResult {
    return {
      channel: 'email',
      recipient: input.recipient,
      status: AlertStatus.Accepted,
    };
  }
}
