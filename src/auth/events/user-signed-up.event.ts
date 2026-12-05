export const USER_SIGNED_UP = 'auth.user.signed-up';

export interface UserSignedUpEvent {
  userId: string;
  email: string;
}
