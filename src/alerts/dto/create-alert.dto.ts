import { IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { AlertChannel } from '../type/alert-channel.type.js';

export class CreateAlertDto {
  @IsEnum(AlertChannel)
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

  @IsOptional()
  @IsString()
  @Matches(/\S/, {
    message: 'subject must not be blank',
  })
  subject?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, {
    message: 'title must not be blank',
  })
  title?: string;
}
