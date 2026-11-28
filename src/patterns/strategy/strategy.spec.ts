import 'reflect-metadata';
import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PricingStrategy, QuoteDto } from './pricing.js';
import {
  PricingContext,
  RegularBasicPricing,
  StrategyBasicService,
  VipBasicPricing,
} from './strategy-basic/strategy-basic.service.js';
import { StrategyMediumModule } from './strategy-medium/strategy-medium.module.js';
import { StrategyMediumService } from './strategy-medium/strategy-medium.service.js';
import { StrategyAdvancedModule } from './strategy-advanced/strategy-advanced.module.js';
import {
  RegularAdvancedPricing,
  StrategyAdvancedService,
  VipAdvancedPricing,
} from './strategy-advanced/strategy-advanced.service.js';

describe('Strategy patterns', () => {
  it('basic replaces its algorithm without replacing its context', () => {
    const context = new PricingContext(new RegularBasicPricing());
    const regular = context.quote({ amount: 100, customerType: 'regular' });
    context.setStrategy(new VipBasicPricing());
    const vip = context.quote({ amount: 100, customerType: 'vip' });

    expect(regular.total).toBe(100);
    expect(vip.total).toBe(80);
  });

  it('medium resolves strategies through dependency injection and keeps requests independent', async () => {
    const module = await Test.createTestingModule({
      imports: [StrategyMediumModule],
    }).compile();
    try {
      const service = module.get(StrategyMediumService);
      expect(service.quote({ amount: 99.99, customerType: 'vip' })).toEqual({
        amount: 99.99,
        customerType: 'vip',
        discount: 20,
        total: 79.99,
      });
      expect(
        service.quote({ amount: 99.99, customerType: 'regular' }).total,
      ).toBe(99.99);
      expect(service.quote({ amount: 99.99, customerType: 'vip' }).total).toBe(
        79.99,
      );
    } finally {
      await module.close();
    }
  });

  it('advanced accepts a new provider without changing selection logic', async () => {
    @Injectable()
    class StaffPricing implements PricingStrategy {
      readonly name = 'staff';

      discount(amountInCents: number): number {
        return amountInCents * 0.5;
      }
    }

    const module = await Test.createTestingModule({
      imports: [
        StrategyAdvancedModule.register([
          RegularAdvancedPricing,
          VipAdvancedPricing,
          StaffPricing,
        ]),
      ],
    }).compile();
    try {
      const service = module.get(StrategyAdvancedService);
      expect(service.listStrategies()).toEqual(['regular', 'vip', 'staff']);
      expect(service.quote({ amount: 100, customerType: 'staff' }).total).toBe(
        50,
      );
      expect(service.quote({ amount: 100, customerType: 'vip' }).total).toBe(
        80,
      );
      expect(service.quote({ amount: 100, customerType: 'staff' }).total).toBe(
        50,
      );
      expect(() =>
        service.quote({ amount: 100, customerType: 'unknown' }),
      ).toThrow('customerType must be one of');
    } finally {
      await module.close();
    }
  });

  it('advanced rejects empty registrations through the public module API', async () => {
    await expect(
      Test.createTestingModule({
        imports: [StrategyAdvancedModule.register([])],
      }).compile(),
    ).rejects.toThrow('at least one');
  });

  it('advanced rejects duplicate names through the public module API', async () => {
    @Injectable()
    class DuplicatePricing implements PricingStrategy {
      readonly name = 'regular';

      discount(): number {
        return 0;
      }
    }

    await expect(
      Test.createTestingModule({
        imports: [
          StrategyAdvancedModule.register([
            RegularAdvancedPricing,
            DuplicatePricing,
          ]),
        ],
      }).compile(),
    ).rejects.toThrow('unique');
  });

  it.each([-1, NaN, Infinity, 1_000_000_001, 1.234])(
    'rejects invalid amount %s',
    (amount) => {
      expect(() =>
        new StrategyBasicService().quote({ amount, customerType: 'vip' }),
      ).toThrow('Provide an amount');
    },
  );

  it.each([null, {}, { amount: 10, customerType: ' ' }])(
    'rejects incomplete input %s',
    (input) => {
      expect(() => new StrategyBasicService().quote(input as QuoteDto)).toThrow(
        'Provide an amount',
      );
    },
  );

  it('rejects unknown selections without leaking prototype properties', () => {
    expect(() =>
      new StrategyBasicService().quote({
        amount: 100,
        customerType: 'toString',
      }),
    ).toThrow('customerType must be regular or vip');
  });

  it.each([-1, NaN, Infinity, 10_001])(
    'rejects invalid strategy output %s',
    (discount) => {
      const strategy: PricingStrategy = {
        name: 'broken',
        discount: () => discount,
      };
      expect(() =>
        new PricingContext(strategy).quote({
          amount: 100,
          customerType: 'broken',
        }),
      ).toThrow('Invalid discount');
    },
  );

  it('rounds a half-cent discount once and subtracts integer cents', () => {
    const strategy: PricingStrategy = {
      name: 'half',
      discount: (amountInCents) => amountInCents / 2,
    };
    expect(
      new PricingContext(strategy).quote({
        amount: 0.01,
        customerType: 'half',
      }),
    ).toEqual({ amount: 0.01, customerType: 'half', discount: 0.01, total: 0 });
  });
});
