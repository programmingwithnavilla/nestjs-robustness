import { BadRequestException, Injectable } from '@nestjs/common';
import { DeliveryInput, DeliveryResult } from './logistics.type.js';
import { Truck } from './transport/truck.js';
import { Ship } from './transport/ship.js';

@Injectable()
export class LogisticsService {
  createDelivery(input: DeliveryInput): DeliveryResult {
    switch (input.transport) {
      case 'road':
        const truck = new Truck();
        return truck.delivery(input);
      case 'sea':
        const ship = new Ship();
        return ship.delivery(input);
      default:
        throw new BadRequestException('transport must be road or sea');
    }
  }
}
