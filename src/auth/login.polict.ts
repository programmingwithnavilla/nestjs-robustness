export interface LoginPolicy {
  readonly passwordRequired: true;
  readonly otpReqiured: boolean;
  readonly notifyOnSuccessByEmail: boolean;
}
