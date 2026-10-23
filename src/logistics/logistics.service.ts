import { BadRequestException, Injectable } from '@nestjs/common';
import { DeliveryInput, DeliveryResult } from './logistics.type.js';
import { Truck } from './transport/truck.js';
import { Ship } from './transport/ship.js';
import { LogisticsCreator } from './creator/logistics.creator.js';
import { RoadLogisticsCreator } from './creator/road-logistics.creator.js';
import { SeaLogisticsCreator } from './creator/sea-logistics.creator.js';

@Injectable()
export class LogisticsService {
  constructor(
    private readonly roadLogistics: RoadLogisticsCreator,
    private readonly seaLogistics: SeaLogisticsCreator,
  ) {}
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

  createDeliveryV2(input: DeliveryInput): DeliveryResult {
    let creator: LogisticsCreator;

    switch (input.transport) {
      case 'road':
        creator = this.roadLogistics;
        break;
      case 'sea':
        creator = this.roadLogistics;
        break;
      default:
        throw new BadRequestException('transport must be road or sea');
    }

    return creator.planDelivery(input);
  }
}
