import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import {
  EMAIL_GATEWAY,
  PUSH_GATEWAY,
  SMS_GATEWAY,
} from './notification.tokens.js';
import { FakeEmailGateway } from './infrastructure/fake-email.gateway.js';
import { FakeSmsGateway } from './infrastructure/fake-sms.gateway.js';
import { FakePushGateway } from './infrastructure/fake-push.gateway.js';
import { EmailNotificationCreator } from './application/creator/email-notification.creator.js';
import { EmailGateway } from './ports/email-gateway.js';
import { PushNotificationCreator } from './application/creator/push-notification.creator.js';
import { PushGateway } from './ports/push-gateway.js';
import { SmsNotificationCreator } from './application/creator/sms-notificatoin.creator.js';
import { SmsGateway } from './ports/sms-gateway.js';

@Module({
  controllers: [NotificationsController],
  providers: [
    {
      provide: EMAIL_GATEWAY,
      useClass: FakeEmailGateway,
    },
    {
      provide: SMS_GATEWAY,
      useClass: FakeSmsGateway,
    },
    {
      provide: PUSH_GATEWAY,
      useClass: FakePushGateway,
    },
    {
      provide: EmailNotificationCreator,
      useFactory: (gateway: EmailGateway): EmailNotificationCreator =>
        new EmailNotificationCreator(gateway),
      inject: [EMAIL_GATEWAY],
    },
    {
      provide: PushNotificationCreator,
      useFactory: (gateway: PushGateway): PushNotificationCreator =>
        new PushNotificationCreator(gateway),
      inject: [PUSH_GATEWAY],
    },
    {
      provide: SmsNotificationCreator,
      useFactory: (gateway: SmsGateway): SmsNotificationCreator =>
        new SmsNotificationCreator(gateway),
      inject: [SMS_GATEWAY],
    },
  ],
})
export class NotificationsModule {}
