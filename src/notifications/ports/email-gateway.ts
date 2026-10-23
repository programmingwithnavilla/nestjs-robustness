import { EmailNotificationInput } from '../domain/notification-input.js';

export type EmailSubmission = Pick<
  EmailNotificationInput,
  'recipient' | 'subject' | 'message'
>;

export type ProviderAcceptance = Readonly<{
  providerMessageId: string;
}>;

export interface EmailGateway {
  submit(input: EmailSubmission): Promise<ProviderAcceptance>;
}
