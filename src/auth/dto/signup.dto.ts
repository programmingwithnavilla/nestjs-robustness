import { IsString, IsEmail } from 'class-validator';

export class SignupDto {
  @IsString()
  @IsEmail()
  email!: string;
}
