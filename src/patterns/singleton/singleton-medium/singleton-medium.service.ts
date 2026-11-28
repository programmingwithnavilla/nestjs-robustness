import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

// Nest's default provider scope shares an instance within one application.
@Injectable()
export class SingletonMediumService {
  private count = 0;
  readonly instanceId = randomUUID();

  snapshot() {
    return { count: this.count, instanceId: this.instanceId };
  }

  increment() {
    this.count += 1;
    return this.snapshot();
  }
}

@Injectable()
export class CounterReader {
  constructor(
    @Inject(SingletonMediumService)
    private readonly counter: SingletonMediumService,
  ) {}

  read() {
    return this.counter.snapshot();
  }
}

@Injectable()
export class CounterWriter {
  constructor(
    @Inject(SingletonMediumService)
    private readonly counter: SingletonMediumService,
  ) {}

  increment() {
    return this.counter.increment();
  }
}
