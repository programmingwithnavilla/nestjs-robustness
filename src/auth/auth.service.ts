import { Injectable } from '@nestjs/common';
import { LoginPolicy } from './login.polict.js';
import { LoginPolicyMode } from './login-policy-mode.js';
import { LoginPolicyBuilder } from './login-policy.builder.js';

@Injectable()
export class AuthService {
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
