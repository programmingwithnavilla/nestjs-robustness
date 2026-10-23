export type TransportType = 'road' | 'sea';

export interface DeliveryInput {
  transport: TransportType;
  cargo: string;
  destination: string;
}

export interface DeliveryResult {
  transport: 'truk' | 'ship';
  cargo: string;
  destination: string;
  status: 'scheduled';
}
