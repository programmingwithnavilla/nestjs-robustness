import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { LogisticsModule } from './logistics/logistics.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SingeltonModule } from './singelton/singelton.module.js';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    LogisticsModule,
    NotificationsModule,
    NotificationsModule,
    AlertsModule,
    AuthModule,
    SingeltonModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
