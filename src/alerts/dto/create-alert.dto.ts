import { IsIn, IsString, Matches } from 'class-validator';
import type { AlertChannel } from '../type/alert.types.js';

export class CreateAlertDto {
  @IsIn(['email', 'sms', 'push'])
  channel!: AlertChannel;

  @IsString()
  @Matches(/\S/, {
    message: 'message must not be blank',
  })
  recipient!: string;

  @IsString()
  @Matches(/\S/, {
    message: 'message must not be blank',
  })
  message!: string;
}
