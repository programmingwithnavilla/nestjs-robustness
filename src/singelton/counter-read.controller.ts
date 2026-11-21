import { Controller, Get } from '@nestjs/common';
import { CounterService } from './counter.service.js';
import { SingeltonV2Service } from '../singeltonv2/singelton.service.js';

@Controller('singleton')
export class CounterReadController {
  constructor(private readonly counterService: CounterService) {}
  private authService: SingeltonV2Service;

  @Get('count')
  async getCount() {
    const auth = SingeltonV2Service.getInstance();

    const res = await auth.validateUser('admin', 'password');
    return {
      count: this.counterService.getCount(),
      res,
    };
  }
}
