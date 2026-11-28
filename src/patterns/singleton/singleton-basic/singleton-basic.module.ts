import { Module } from '@nestjs/common';
import { SingletonBasicController } from './singleton-basic.controller.js';
import { SingletonBasicService } from './singleton-basic.service.js';

@Module({
  controllers: [SingletonBasicController],
  providers: [
    {
      provide: SingletonBasicService,
      useFactory: () => SingletonBasicService.getInstance(),
    },
  ],
  exports: [SingletonBasicService],
})
export class SingletonBasicModule {}
