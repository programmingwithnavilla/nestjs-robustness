import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller.js';
import { AuthModule } from './auth.module.js';
import { LoginPolicyMode } from './login-policy-mode.js';

describe('AuthController', () => {
  it('still previews the login policy', async () => {
    const context = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), AuthModule],
    }).compile();

    try {
      const controller = context.get(AuthController);
      expect(
        controller.previewLoginPolicy({ mode: LoginPolicyMode.OtpWithEmail }),
      ).toEqual({
        passwordRequired: true,
        otpReqiured: true,
        notifyOnSuccessByEmail: true,
      });
    } finally {
      await context.close();
    }
  });
});
