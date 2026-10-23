import { Injectable } from '@nestjs/common';
import { Notification } from 'rxjs';

@Injectable()
export class AppService {
  getHello(): string {
    return 'task don';
  }
}
