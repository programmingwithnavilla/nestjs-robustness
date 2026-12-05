import { Module } from '@nestjs/common';
import { SignupLogger } from './signup-logger.js';

@Module({
  providers: [SignupLogger],
})
export class LoggerModule {}
