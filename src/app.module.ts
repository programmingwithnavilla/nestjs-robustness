import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { ConfigModule } from '@nestjs/config';
import { RobutnessModule } from './robutness/robutness.module.js';
import { ResilienceModule } from './resilience/resilience.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './auth/auth.module.js';
import { LoggerModule } from './logger/logger.module.js';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    LoggerModule,
    AlertsModule,
    AuthModule,
    RobutnessModule,
    ResilienceModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
