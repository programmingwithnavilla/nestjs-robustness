import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'node:crypto';
import type { SignupDto } from './dto/signup.dto.js';
import { USER_SIGNED_UP } from './events/user-signed-up.event.js';
import type { UserSignedUpEvent } from './events/user-signed-up.event.js';
import { LoginPolicy } from './login.polict.js';
import { LoginPolicyMode } from './login-policy-mode.js';
import { LoginPolicyBuilder } from './login-policy.builder.js';

export interface SignupUser {
  id: string;
  email: string;
}

@Injectable()
export class AuthService {
  private readonly usersByEmail = new Map<string, SignupUser>();

  constructor(
    @Inject(EventEmitter2) private readonly eventEmitter: EventEmitter2,
  ) {}

  signup({ email }: SignupDto): SignupUser {
    const normalizedEmail = email.toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      throw new ConflictException('Email is already registered');
    }

    const user = { id: randomUUID(), email: normalizedEmail };
    this.usersByEmail.set(normalizedEmail, user);

    const event: UserSignedUpEvent = { userId: user.id, email: user.email };
    this.eventEmitter.emit(USER_SIGNED_UP, event);
    return user;
  }

  buildPolicy(mode: LoginPolicyMode): LoginPolicy {
    const builder = new LoginPolicyBuilder();

    switch (mode) {
      case LoginPolicyMode.Basic:
        return builder.build();
      case LoginPolicyMode.Otp:
        return builder.requireOtp().build();
      case LoginPolicyMode.OtpWithEmail:
        return builder.requireOtp().notifyOnSuccessByEmail().build();

      default:
        throw new Error('mode must be basic, otp or otp with Email');
    }
  }
}
