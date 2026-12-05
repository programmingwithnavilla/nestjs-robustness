import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { USER_SIGNED_UP } from '../auth/events/user-signed-up.event.js';
import type { UserSignedUpEvent } from '../auth/events/user-signed-up.event.js';

@Injectable()
export class SignupLogger {
  @OnEvent(USER_SIGNED_UP)
  logSignup(event: UserSignedUpEvent): void {
    console.log(`[Logger] signup completed for user ${event.userId}`);
  }
}
