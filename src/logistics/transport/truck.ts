import { DeliveryInput, DeliveryResult } from '../logistics.type.js';
import {
  Transport,
  TRANSPORT_VEHICLE_TYPE,
  TransportInput,
} from './transport.interface.js';

export class Truck {
  delivery(
    input: Pick<DeliveryInput, 'cargo' | 'destination'>,
  ): DeliveryResult {
    return {
      transport: TRANSPORT_VEHICLE_TYPE.Truck,
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
    };
  }
}

export class TruckV2 implements Transport {
  delivery(input: TransportInput): DeliveryResult {
    return {
      cargo: input.cargo,
      destination: input.cargo,
      transport: TRANSPORT_VEHICLE_TYPE.Truck,
      status: 'scheduled',
    };
  }
}
