import { Injectable } from '@nestjs/common';

@Injectable()
export class SingeltonV2Service {
  private static instance: SingeltonV2Service;

  private constructor() {}

  static getInstance(): SingeltonV2Service {
    if (!this.instance) {
      SingeltonV2Service.instance = new SingeltonV2Service();
    }
    return this.instance;
  }

  async validateUser(username: string, password: string): Promise<boolean> {
    return username === 'admin' && password === 'password';
  }
}
