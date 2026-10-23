import { DeliveryInput, DeliveryResult } from '../logistics.type.js';
import {
  Transport,
  TransportVehicleType,
  TransportInput,
} from './transport.interface.js';

export class Ship {
  delivery(
    input: Pick<DeliveryInput, 'cargo' | 'destination'>,
  ): DeliveryResult {
    return {
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
      transport: TransportVehicleType.Ship,
    };
  }
}

export class ShipV2 implements Transport {
  delivery(input: TransportInput): DeliveryResult {
    return {
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
      transport: TransportVehicleType.Ship,
    };
  }
}
