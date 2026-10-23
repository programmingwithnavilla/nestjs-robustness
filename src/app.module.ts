import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { LogisticsModule } from './logistics/logistics.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [LogisticsModule, NotificationsModule, NotificationsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
