import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { QuoteDto } from '../pricing.js';
import { StrategyMediumService } from './strategy-medium.service.js';

@Controller('patterns/strategy/medium')
export class StrategyMediumController {
  constructor(
    @Inject(StrategyMediumService)
    private readonly service: StrategyMediumService,
  ) {}

  @Post('quote')
  @HttpCode(200)
  quote(@Body() input: QuoteDto) {
    return this.service.quote(input);
  }
}
