import { BadRequestException, Injectable } from '@nestjs/common';
import { calculateQuote, validateQuote } from '../pricing.js';
import type { PricingStrategy, QuoteDto } from '../pricing.js';

export class RegularBasicPricing implements PricingStrategy {
  readonly name = 'regular';

  discount(_amountInCents: number): number {
    return 0;
  }
}

export class VipBasicPricing implements PricingStrategy {
  readonly name = 'vip';

  discount(amountInCents: number): number {
    return amountInCents * 0.2;
  }
}

// The context delegates its algorithm to an interchangeable strategy.
export class PricingContext {
  constructor(private strategy: PricingStrategy) {}

  setStrategy(strategy: PricingStrategy): void {
    this.strategy = strategy;
  }

  quote(input: QuoteDto) {
    validateQuote(input);
    return calculateQuote(input, this.strategy);
  }
}

@Injectable()
export class StrategyBasicService {
  quote(input: QuoteDto) {
    validateQuote(input);
    let strategy: PricingStrategy;
    switch (input.customerType) {
      case 'regular':
        strategy = new RegularBasicPricing();
        break;
      case 'vip':
        strategy = new VipBasicPricing();
        break;
      default:
        throw new BadRequestException('customerType must be regular or vip');
    }
    // Each request has its own context, so strategy selection cannot leak.
    return new PricingContext(strategy).quote(input);
  }
}
