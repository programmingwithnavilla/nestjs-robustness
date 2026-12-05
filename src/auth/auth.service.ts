import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthService {
  signup(email: string) {
    console.log('email', email);
  }
}
