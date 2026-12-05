import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { SignupUser } from './auth.service.js';
import { SelectLoginPolicyDto } from './dto/select-login-policy.dto.js';
import { SignupDto } from './dto/signup.dto.js';
import type { LoginPolicy } from './login.polict.js';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly service: AuthService) {}

  @Post('signup')
  signup(@Body() dto: SignupDto): SignupUser {
    return this.service.signup(dto);
  }

  @Post('policies/preview')
  @HttpCode(HttpStatus.OK)
  previewLoginPolicy(@Body() dto: SelectLoginPolicyDto): LoginPolicy {
    return this.service.buildPolicy(dto.mode);
  }
}
