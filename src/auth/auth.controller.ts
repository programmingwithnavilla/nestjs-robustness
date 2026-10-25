import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { SelectLoginPolicyDto } from './dto/select-login-policy.dto.js';
import type { LoginPolicy } from './login.polict.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Post('policies/preview')
  @HttpCode(HttpStatus.OK)
  previewLoginPolicy(@Body() dto: SelectLoginPolicyDto): LoginPolicy {
    return this.service.buildPolicy(dto.mode);
  }
}
