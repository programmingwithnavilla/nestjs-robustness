export type TransportType = 'road' | 'sea';

export interface DeliveryInput {
  transport: TransportType;
  cargo: string;
  destination: string;
}

export interface DeliveryResult {
  transport: 'truck' | 'ship';
  cargo: string;
  destination: string;
  status: 'scheduled';
}
