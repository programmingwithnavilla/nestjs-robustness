import { randomUUID } from 'node:crypto';

import type {
  EmailGateway,
  EmailSubmission,
  ProviderAcceptance,
} from '../ports/email-gateway.js';

export class FakeEmailGateway implements EmailGateway {
  submit(_input: EmailSubmission): Promise<ProviderAcceptance> {
    return Promise.resolve({
      providerMessageId: `fake-email-${randomUUID()}`,
    });
  }
}
