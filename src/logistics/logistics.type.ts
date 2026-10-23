import { TRANSPORT_VEHICLE_TYPE } from './transport/transport.interface.js';

export type TransportType = 'road' | 'sea';

export interface DeliveryInput {
  transport: TransportType;
  cargo: string;
  destination: string;
}

export interface DeliveryResult {
  transport: TRANSPORT_VEHICLE_TYPE;
  cargo: string;
  destination: string;
  status: 'scheduled';
}
