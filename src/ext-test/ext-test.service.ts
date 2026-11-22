import { Injectable } from '@nestjs/common';
import { Users } from './user.interface.js';

@Injectable()
export class ExtTestService {
  async getUserList(): Promise<Users[]> {
    try {
      console.log('service called');
      return await this.retryFetch<Users[]>(async () => {
        const res = await fetch('https://fakestoreapi.com/users');
        if (!res.ok) {
          console.log('in if ok');
          throw new Error(
            `Failed to fetch user list. Status code: ${res.status}`,
          );
        }
        const response = await res.json();
        return response;
      });
    } catch (error) {
      console.log('in error');
      console.error('Error fetching user list:', error);
      throw error;
    }
  }

  private retryFetch<T>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 1000,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      console.log('Retrying fetch operation...');
      const attempt = async (n: number) => {
        try {
          console.log('in try');
          const result = await fn();
          resolve(result);
        } catch (error) {
          if (n <= 1) {
            reject(error);
          } else {
            console.warn(
              `Retrying... Attempts left: ${n - 1}. Error: ${error}`,
            );
            setTimeout(() => attempt(n - 1), delay);
          }
        }
      };
      attempt(retries);
    });
  }
}
