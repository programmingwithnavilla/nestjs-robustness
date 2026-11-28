import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { calculateQuote, validateQuote } from '../pricing.js';
import type { PricingStrategy, QuoteDto } from '../pricing.js';

export const PRICING_STRATEGIES = Symbol('PRICING_STRATEGIES');

@Injectable()
export class RegularAdvancedPricing implements PricingStrategy {
  readonly name = 'regular';

  discount(_amountInCents: number): number {
    return 0;
  }
}

@Injectable()
export class VipAdvancedPricing implements PricingStrategy {
  readonly name = 'vip';

  discount(amountInCents: number): number {
    return amountInCents * 0.2;
  }
}

@Injectable()
export class StrategyAdvancedService {
  private readonly strategies = new Map<string, PricingStrategy>();

  constructor(
    @Inject(PRICING_STRATEGIES) strategies: readonly PricingStrategy[],
  ) {
    if (strategies.length === 0) {
      throw new Error('Register at least one pricing strategy');
    }
    for (const strategy of strategies) {
      if (
        typeof strategy.name !== 'string' ||
        !strategy.name.trim() ||
        this.strategies.has(strategy.name)
      ) {
        throw new Error('Pricing strategy names must be nonblank and unique');
      }
      this.strategies.set(strategy.name, strategy);
    }
  }

  listStrategies(): string[] {
    return [...this.strategies.keys()];
  }

  quote(input: QuoteDto) {
    validateQuote(input);
    const strategy = this.strategies.get(input.customerType);
    if (!strategy) {
      throw new BadRequestException(
        `customerType must be one of: ${this.listStrategies().join(', ')}`,
      );
    }
    return calculateQuote(input, strategy);
  }
}
