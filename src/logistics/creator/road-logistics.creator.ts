import { Transport } from '../transport/transport.interface.js';
import { TruckV2 } from '../transport/truck.js';
import { LogisticsCreator } from './logistics.creator.js';
import { Injectable } from '@nestjs/common';

@Injectable()
export class RoadLogisticsCreator extends LogisticsCreator {
  protected override createTransport(): Transport {
    return new TruckV2();
  }
}
