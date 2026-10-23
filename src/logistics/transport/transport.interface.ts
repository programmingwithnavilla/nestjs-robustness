import { DeliveryInput, DeliveryResult } from '../logistics.type.js';

export enum TRANSPORT_VEHICLE_TYPE {
  Ship = 'ship',
  Truck = 'truck',
}
export type TransportInput = Pick<DeliveryInput, 'cargo' | 'destination'>;

export interface Transport {
  delivery(input: TransportInput): DeliveryResult;
}
