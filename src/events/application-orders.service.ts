import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'node:crypto';
import { CreateOrderDto } from './create-order.dto.js';
import { ORDER_CREATED, OrderCreatedEvent } from './order-created.event.js';

@Injectable()
export class ApplicationOrdersService {
  private readonly logger = new Logger(ApplicationOrdersService.name);

  constructor(@Inject(EventEmitter2) private readonly events: EventEmitter2) {}

  async create(input: CreateOrderDto): Promise<OrderCreatedEvent> {
    console.log('create service');
    const event = new OrderCreatedEvent(randomUUID(), input.product);
    console.log('event', event);
    this.logger.log(`[application] order.created: ${event.orderId}`);
    // The publisher knows the event contract, not the subscriber services.
    // Waiting here makes async reactions observable before the HTTP response.
    await this.events.emitAsync(ORDER_CREATED, event);
    console.log('after raise event');
    return event;
  }
}
