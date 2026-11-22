import { Module } from '@nestjs/common';
import { RobutnesController } from './robutnes.controller.js';
import { RobutnessService } from './robutness.service.js';

@Module({
  controllers: [RobutnesController],
  providers: [RobutnessService],
})
export class RobutnessModule {}
