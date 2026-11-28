import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { calculateQuote, validateQuote } from '../pricing.js';
import type { PricingStrategy, QuoteDto } from '../pricing.js';

@Injectable()
export class RegularMediumPricing implements PricingStrategy {
  readonly name = 'regular';

  discount(_amountInCents: number): number {
    return 0;
  }
}

@Injectable()
export class VipMediumPricing implements PricingStrategy {
  readonly name = 'vip';

  discount(amountInCents: number): number {
    return amountInCents * 0.2;
  }
}

@Injectable()
export class StrategyMediumService {
  private readonly strategies: ReadonlyMap<string, PricingStrategy>;

  constructor(
    @Inject(RegularMediumPricing) regular: RegularMediumPricing,
    @Inject(VipMediumPricing) vip: VipMediumPricing,
  ) {
    this.strategies = new Map<string, PricingStrategy>([
      [regular.name, regular],
      [vip.name, vip],
    ]);
  }

  quote(input: QuoteDto) {
    validateQuote(input);
    const strategy = this.strategies.get(input.customerType);
    if (!strategy) {
      throw new BadRequestException('customerType must be regular or vip');
    }
    return calculateQuote(input, strategy);
  }
}
