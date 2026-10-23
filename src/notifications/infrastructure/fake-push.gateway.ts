import { randomUUID } from 'node:crypto';

import type {
  PushAcceptance,
  PushGateway,
  PushSubmission,
} from '../ports/push-gateway.js';

export class FakePushGateway implements PushGateway {
  submit(_input: PushSubmission): Promise<PushAcceptance> {
    return Promise.resolve({
      providerMessageId: `fake-push-${randomUUID()}`,
    });
  }
}
