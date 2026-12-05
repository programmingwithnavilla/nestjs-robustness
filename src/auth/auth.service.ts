import { ConflictException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  constructor(private readonly event: EventEmitter2) {}

  private user: Map<string, unknown> = new Map();

  signup(email: string) {
    console.log('email', email);
    if (this.user.has(email))
      throw new ConflictException('Email already exsits');
    const newUser = { id: randomUUID(), email: email };
    this.user.set(email, newUser);
    console.log('after set');
    const hadListener = this.event.emit('auth.user.signed-up', {
      userId: newUser.id,
      email: newUser.email,
    });
    console.log('after emait');
    return newUser;
  }
}
