import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { CreateOrderDto } from './create-order.dto.js';
import { ORDER_CREATED, OrderCreatedEvent } from './order-created.event.js';

@Injectable()
export class ClassOrdersService implements OnModuleDestroy {
  private readonly logger = new Logger(ClassOrdersService.name);
  // Each service instance owns a separate bus, even with the same event name.
  private readonly events = new EventEmitter<{
    'order.created': [event: OrderCreatedEvent];
  }>();

  constructor() {
    // Register once per instance, not once per HTTP request.
    this.events.on(ORDER_CREATED, (event) => {
      this.logger.log(`[class] audit: ${event.orderId}`);
    });
  }

  create(input: CreateOrderDto): OrderCreatedEvent {
    // Simulated creation: this teaching example does not use a database.
    console.log('create order class service');
    const event = new OrderCreatedEvent(randomUUID(), input.product);
    this.logger.log(`[class] order.created: ${event.orderId}`);
    this.events.emit(ORDER_CREATED, event);
    return event;
  }

  onModuleDestroy(): void {
    this.events.removeAllListeners();
  }
}
