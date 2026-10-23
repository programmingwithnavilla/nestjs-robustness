import { randomUUID } from 'node:crypto';

import type {
  SmsAcceptance,
  SmsGateway,
  SmsSubmission,
} from '../ports/sms-gateway.js';

export class FakeSmsGateway implements SmsGateway {
  submit(_input: SmsSubmission): Promise<SmsAcceptance> {
    return Promise.resolve({
      providerMessageId: `fake-sms-${randomUUID()}`,
    });
  }
}
