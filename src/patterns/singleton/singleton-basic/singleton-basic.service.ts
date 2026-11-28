import { randomUUID } from 'node:crypto';

// The private constructor and static accessor share one instance per process.
export class SingletonBasicService {
  private static instance: SingletonBasicService | undefined;
  private count = 0;
  readonly instanceId = randomUUID();

  private constructor() {}

  static getInstance(): SingletonBasicService {
    return (this.instance ??= new SingletonBasicService());
  }

  snapshot() {
    return { count: this.count, instanceId: this.instanceId };
  }

  increment() {
    this.count += 1;
    return this.snapshot();
  }
}
