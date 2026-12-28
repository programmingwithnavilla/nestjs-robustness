import { Injectable } from '@nestjs/common';
import type { Users } from '../common/types/user.interface.js';

@Injectable()
export class RobutnessService {
  async getUsers() {
    const res = await this.retryFetch<Users[]>(this.readUser);
    return res;
  }

  private async readUser(): Promise<Users[]> {
    try {
      const res = await fetch('https://fakestoreapi.com/users');
      const response = await res.json();
      return response;
    } catch (error) {
      throw error;
    }
  }

  private retryFetch<T>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 3000,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      console.log('in Promise');
      const attempt = async (n: number) => {
        try {
          const result = await fn();
          console.log('in Proresultmise');

          resolve(result);
        } catch (error) {
          console.log('in error');
          if (n <= 1) {
            reject(error);
          } else {
            setTimeout(() => {
              attempt(n - 1);
            }, delay);
          }
        }
      };
      attempt(retries);
    });
  }
}
