import { ShipV2 } from '../transport/ship.js';
import { Transport } from '../transport/transport.interface.js';
import { LogisticsCreator } from './logistics.creator.js';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SeaLogisticsCreator extends LogisticsCreator {
  protected override createTransport(): Transport {
    return new ShipV2();
  }
}
