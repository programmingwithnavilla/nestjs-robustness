import { Controller, Get, Inject, Post } from '@nestjs/common';
import { CounterReader, CounterWriter } from './singleton-medium.service.js';

@Controller('patterns/singleton/medium')
export class SingletonMediumController {
  constructor(
    @Inject(CounterReader) private readonly reader: CounterReader,
    @Inject(CounterWriter) private readonly writer: CounterWriter,
  ) {}

  @Get()
  read() {
    return this.reader.read();
  }

  @Post('increment')
  increment() {
    return this.writer.increment();
  }
}
