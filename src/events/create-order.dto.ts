import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  product!: string;
}
