import { Body, Controller, Inject, Post, ValidationPipe } from '@nestjs/common';
import { ApplicationOrdersService } from './application-orders.service.js';
import { ClassOrdersService } from './class-orders.service.js';
import { CreateOrderDto } from './create-order.dto.js';

// Explicit expectedType also validates when the test runner omits TS metadata.
const orderBodyPipe = new ValidationPipe({
  expectedType: CreateOrderDto,
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

@Controller('events')
export class EventsController {
  constructor(
    @Inject(ClassOrdersService)
    private readonly classOrders: ClassOrdersService,
    @Inject(ApplicationOrdersService)
    private readonly applicationOrders: ApplicationOrdersService,
  ) {}

  @Post('class/orders')
  createClassOrder(@Body(orderBodyPipe) input: CreateOrderDto) {
    return this.classOrders.create(input);
  }

  @Post('application/orders')
  createApplicationOrder(@Body(orderBodyPipe) input: CreateOrderDto) {
    console.log('controller start');
    return this.applicationOrders.create(input);
  }
}
