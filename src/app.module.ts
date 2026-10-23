import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { LogisticsModule } from './logistics/logistics.module.js';

@Module({
  imports: [LogisticsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
