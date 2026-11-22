import { Controller, Get } from '@nestjs/common';
import { ExtTestService } from './ext-test.service.js';
import { Users } from './user.interface.js';

@Controller('ext-test')
export class ExtTestController {
  constructor(private readonly extTestService: ExtTestService) {}

  @Get()
  async getHello(): Promise<Users[]> {
    console.log('controller called');
    return this.extTestService.getUserList();
  }
}
