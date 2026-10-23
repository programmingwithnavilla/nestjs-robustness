import { PushNotificationInput } from '../domain/notification-input.js';

export type PushSubmission = Pick<
  PushNotificationInput,
  'message' | 'recipient' | 'title'
>;

export type PushAcceptance = Readonly<{
  providerMessageId: string;
}>;
export interface PushGateway {
  submit(input: PushSubmission): Promise<PushAcceptance>;
}
