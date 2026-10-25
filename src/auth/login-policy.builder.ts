import { LoginPolicy } from './login.polict.js';

export class LoginPolicyBuilder {
  private otpRequired = false;
  private notifyOnSuccessByEmailEnabled = false;

  requireOtp(): this {
    this.otpRequired = true;
    return this;
  }

  notifyOnSuccessByEmail(): this {
    this.notifyOnSuccessByEmailEnabled = true;
    return this;
  }

  build(): LoginPolicy {
    return {
      passwordRequired: true,
      notifyOnSuccessByEmail: this.notifyOnSuccessByEmailEnabled,
      otpReqiured: this.otpRequired,
    };
  }
}
