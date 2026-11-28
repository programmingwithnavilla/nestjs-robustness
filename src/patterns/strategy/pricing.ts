import { BadRequestException } from '@nestjs/common';
import { IsNumber, IsString, Matches, Max, Min } from 'class-validator';

export class QuoteDto {
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  amount!: number;

  @IsString()
  @Matches(/\S/)
  customerType!: string;
}

export interface PricingStrategy {
  readonly name: string;
  /** The input and result are in cents; the context rounds the discount once. */
  discount(amountInCents: number): number;
}

export interface PriceQuote {
  amount: number;
  customerType: string;
  discount: number;
  total: number;
}

export function validateQuote(input: QuoteDto): void {
  if (
    !input ||
    !Number.isFinite(input.amount) ||
    input.amount < 0 ||
    input.amount > 1_000_000_000 ||
    Number(input.amount.toFixed(2)) !== input.amount ||
    typeof input.customerType !== 'string' ||
    !input.customerType.trim()
  ) {
    throw new BadRequestException(
      'Provide an amount from 0 to 1000000000 with at most two decimals and a customerType',
    );
  }
}

export function calculateQuote(
  input: QuoteDto,
  strategy: PricingStrategy,
): PriceQuote {
  const amountInCents = Math.round(input.amount * 100);
  const rawDiscount = strategy.discount(amountInCents);
  if (
    !Number.isFinite(rawDiscount) ||
    rawDiscount < 0 ||
    rawDiscount > amountInCents
  ) {
    throw new Error(`Invalid discount from strategy: ${strategy.name}`);
  }
  const discountInCents = Math.round(rawDiscount);
  return {
    amount: input.amount,
    customerType: input.customerType,
    discount: discountInCents / 100,
    total: (amountInCents - discountInCents) / 100,
  };
}
