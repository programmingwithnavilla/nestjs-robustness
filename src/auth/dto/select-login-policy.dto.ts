import { IsEnum } from 'class-validator';

import { LoginPolicyMode } from '../login-policy-mode.js';

export class SelectLoginPolicyDto {
  @IsEnum(LoginPolicyMode)
  mode!: LoginPolicyMode;
}
