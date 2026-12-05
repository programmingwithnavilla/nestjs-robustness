import { Injectable, Logger, Module } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { setImmediate } from 'node:timers/promises';
import { ORDER_CREATED, OrderCreatedEvent } from './order-created.event.js';

@Injectable()
export class OrderNotificationsListener {
  private readonly logger = new Logger(OrderNotificationsListener.name);

  @OnEvent(ORDER_CREATED, { suppressErrors: false })
  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    console.log('handleOrderCreated');
    // Simulate async I/O. No real email or notification is sent.
    await setImmediate();
    this.logger.log(`[application] notification: ${event.orderId}`);
  }
}

@Module({ providers: [OrderNotificationsListener] })
export class OrderNotificationsModule {}
