import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { QuoteDto } from '../pricing.js';
import { StrategyBasicService } from './strategy-basic.service.js';

@Controller('patterns/strategy/basic')
export class StrategyBasicController {
  constructor(
    @Inject(StrategyBasicService)
    private readonly service: StrategyBasicService,
  ) {}

  @Post('quote')
  @HttpCode(200)
  quote(@Body() input: QuoteDto) {
    return this.service.quote(input);
  }
}
