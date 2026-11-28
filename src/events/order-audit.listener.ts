import { Injectable, Logger, Module } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ORDER_CREATED, OrderCreatedEvent } from './order-created.event.js';

@Injectable()
export class OrderAuditListener {
  private readonly logger = new Logger(OrderAuditListener.name);

  @OnEvent(ORDER_CREATED, { suppressErrors: false })
  handleOrderCreated(event: OrderCreatedEvent): void {
    this.logger.log(`[application] audit: ${event.orderId}`);
  }
}

@Module({ providers: [OrderAuditListener] })
export class OrderAuditModule {}
