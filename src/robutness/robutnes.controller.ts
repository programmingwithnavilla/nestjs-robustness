import { Controller, Get } from '@nestjs/common';
import { RobutnessService } from './robutness.service.js';

@Controller('robut')
export class RobutnesController {
  constructor(private readonly robutnesService: RobutnessService) {}
  @Get()
  async getUser() {
    return await this.robutnesService.getUsers();
  }
}
