import { DeliveryInput, DeliveryResult } from '../logistics.type.js';
import {
  Transport,
  TRANSPORT_VEHICLE_TYPE,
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
      transport: TRANSPORT_VEHICLE_TYPE.Ship,
    };
  }
}

export class ShipV2 implements Transport {
  delivery(input: TransportInput): DeliveryResult {
    return {
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
      transport: TRANSPORT_VEHICLE_TYPE.Ship,
    };
  }
}
