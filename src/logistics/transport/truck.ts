import { DeliveryInput, DeliveryResult } from '../logistics.type.js';
import {
  Transport,
  TransportVehicleType,
  TransportInput,
} from './transport.interface.js';

export class Truck {
  delivery(
    input: Pick<DeliveryInput, 'cargo' | 'destination'>,
  ): DeliveryResult {
    return {
      transport: TransportVehicleType.Truck,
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
      destination: input.destination,
      transport: TransportVehicleType.Truck,
      status: 'scheduled',
    };
  }
}
