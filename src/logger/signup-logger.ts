import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class SignupLogger {
  @OnEvent('auth.user.signed-up')
  logSignup(event: { userId: string }) {
    console.log(`[Logger] signup completed for user ${event.userId}`);
  }
}
