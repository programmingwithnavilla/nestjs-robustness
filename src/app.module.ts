import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { LogisticsModule } from './logistics/logistics.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { SingeltonModule } from './singelton/singelton.module.js';
import { ConfigModule } from '@nestjs/config';
import { ExtTestModule } from './ext-test/ext-test.module.js';
import { RobutnessModule } from './robutness/robutness.module.js';
import { CircuitBreakerModule } from './circuit-breaker/circuit-breaker.module.js';
import { PatternsModule } from './patterns/patterns.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { EventsModule } from './events/events.module.js';
import { LoggerModule } from './logger/logger.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    EventsModule,
    PatternsModule,
    LogisticsModule,
    NotificationsModule,
    NotificationsModule,
    AlertsModule,
    AuthModule,
    LoggerModule,
    RobutnessModule,
    SingeltonModule,
    ExtTestModule,
    CircuitBreakerModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
