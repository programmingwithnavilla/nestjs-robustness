import { DeliveryInput, DeliveryResult } from '../logistics.type.js';

export enum TransportVehicleType {
  Ship = 'ship',
  Truck = 'truck',
}
export type TransportInput = Pick<DeliveryInput, 'cargo' | 'destination'>;

export interface Transport {
  delivery(input: TransportInput): DeliveryResult;
}
