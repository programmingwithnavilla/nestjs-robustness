import { TransportVehicleType } from './transport/transport.interface.js';

export type TransportType = 'road' | 'sea';
export enum TransportMode {
  Road = 'road',
  Sea = 'sea',
}
export interface DeliveryInput {
  transport: TransportMode;
  cargo: string;
  destination: string;
}

export interface DeliveryResult {
  transport: TransportVehicleType;
  cargo: string;
  destination: string;
  status: 'scheduled';
}
