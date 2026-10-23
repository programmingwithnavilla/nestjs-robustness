import { DeliveryInput, DeliveryResult } from '../logistics.type.js';

export class Truck {
  delivery(
    input: Pick<DeliveryInput, 'cargo' | 'destination'>,
  ): DeliveryResult {
    return {
      transport: 'truck',
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
    };
  }
}
