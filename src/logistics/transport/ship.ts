import { DeliveryInput, DeliveryResult } from '../logistics.type.js';

export class Ship {
  delivery(
    input: Pick<DeliveryInput, 'cargo' | 'destination'>,
  ): DeliveryResult {
    return {
      cargo: input.cargo,
      destination: input.destination,
      status: 'scheduled',
      transport: 'ship',
    };
  }
}
