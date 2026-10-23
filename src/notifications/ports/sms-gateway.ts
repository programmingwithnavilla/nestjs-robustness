import { SmsNotificationInput } from '../domain/notification-input.js';

export type SmsSubmission = Pick<SmsNotificationInput, 'message' | 'recipient'>;

export type SmsAcceptance = {
  providerMessageId: string;
};

export interface SmsGateway {
  submit(input: SmsSubmission): Promise<SmsAcceptance>;
}
