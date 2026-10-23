import { DeliveryResult } from '../logistics.type.js';
import { Transport, TransportInput } from '../transport/transport.interface.js';

export abstract class LogisticsCreator {
  protected abstract createDelivery(): Transport;

  planDelivery(input: TransportInput): DeliveryResult {
    return this.createDelivery().delivery(input);
  }
}
