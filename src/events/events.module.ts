import { Module } from '@nestjs/common';
import { ApplicationOrdersService } from './application-orders.service.js';
import { ClassOrdersService } from './class-orders.service.js';
import { EventsController } from './events.controller.js';
import { OrderAuditModule } from './order-audit.listener.js';
import { OrderNotificationsModule } from './order-notifications.listener.js';

@Module({
  imports: [OrderNotificationsModule, OrderAuditModule],
  controllers: [EventsController],
  providers: [ClassOrdersService, ApplicationOrdersService],
})
export class EventsModule {}
