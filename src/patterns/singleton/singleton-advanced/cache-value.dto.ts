import { IsString, MaxLength } from 'class-validator';

export class CacheValueDto {
  @IsString()
  @MaxLength(1024)
  value!: string;
}
