import { ConflictException } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { LoggerModule } from '../logger/logger.module.js';
import { AuthModule } from './auth.module.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  it('publishes a signup once and the logger module receives it', async () => {
    const context = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), AuthModule, LoggerModule],
    }).compile();
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    try {
      await context.init();
      const service = context.get(AuthService);
      const listener = vi.fn();
      context.get(EventEmitter2).on('auth.user.signed-up', listener);

      const user = service.signup({ email: 'Ada@Example.com' });
      expect(user.email).toBe('ada@example.com');
      expect(() => service.signup({ email: 'ada@example.com' })).toThrow(
        ConflictException,
      );

      expect(listener).toHaveBeenCalledExactlyOnceWith({
        userId: user.id,
        email: user.email,
      });
      expect(log).toHaveBeenCalledExactlyOnceWith(
        `[Logger] signup completed for user ${user.id}`,
      );
    } finally {
      log.mockRestore();
      await context.close();
    }
  });
});
