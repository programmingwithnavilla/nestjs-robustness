export const ORDER_CREATED = 'order.created';

// This class carries data. It neither publishes nor listens to events.
export class OrderCreatedEvent {
  constructor(
    public readonly orderId: string,
    public readonly product: string,
  ) {}
}
