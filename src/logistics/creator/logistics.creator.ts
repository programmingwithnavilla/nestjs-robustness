import { DeliveryResult } from '../logistics.type.js';
import { Transport, TransportInput } from '../transport/transport.interface.js';

export abstract class LogisticsCreator {
  protected abstract createTransport(): Transport;

  planDelivery(input: TransportInput): DeliveryResult {
    return this.createTransport().delivery(input);
  }
}
