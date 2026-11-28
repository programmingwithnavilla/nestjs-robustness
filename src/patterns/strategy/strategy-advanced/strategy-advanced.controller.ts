import { Body, Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { QuoteDto } from '../pricing.js';
import { StrategyAdvancedService } from './strategy-advanced.service.js';

@Controller('patterns/strategy/advanced')
export class StrategyAdvancedController {
  constructor(
    @Inject(StrategyAdvancedService)
    private readonly service: StrategyAdvancedService,
  ) {}

  @Get('strategies')
  listStrategies() {
    return this.service.listStrategies();
  }

  @Post('quote')
  @HttpCode(200)
  quote(@Body() input: QuoteDto) {
    return this.service.quote(input);
  }
}
