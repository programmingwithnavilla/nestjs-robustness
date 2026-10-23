import { Module } from '@nestjs/common';
import { LogisticsController } from './logistics.controller.js';
import { LogisticsService } from './logistics.service.js';
import { RoadLogisticsCreator } from './creator/road-logistics.creator.js';
import { SeaLogisticsCreator } from './creator/sea-logistics.creator.js';

@Module({
  controllers: [LogisticsController],
  providers: [LogisticsService, RoadLogisticsCreator, SeaLogisticsCreator],
})
export class LogisticsModule {}
