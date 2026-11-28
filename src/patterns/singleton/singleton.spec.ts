import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import type { ModuleMetadata } from '@nestjs/common';
import { SingletonBasicService } from './singleton-basic/singleton-basic.service.js';
import { SingletonBasicModule } from './singleton-basic/singleton-basic.module.js';
import { SingletonMediumModule } from './singleton-medium/singleton-medium.module.js';
import {
  CounterReader,
  CounterWriter,
  SingletonMediumService,
} from './singleton-medium/singleton-medium.service.js';
import { SingletonAdvancedModule } from './singleton-advanced/singleton-advanced.module.js';
import {
  SINGLETON_CACHE,
  SingletonAdvancedCache,
} from './singleton-advanced/singleton-advanced.service.js';

describe('Singleton examples', () => {
  const contexts: TestingModule[] = [];

  async function compile(imports: NonNullable<ModuleMetadata['imports']>) {
    const context = await Test.createTestingModule({ imports }).compile();
    contexts.push(context);
    return context;
  }

  afterEach(async () => {
    await Promise.all(contexts.splice(0).map((context) => context.close()));
    vi.restoreAllMocks();
  });

  it('basic reuses its process-level instance, including through Nest', async () => {
    const first = SingletonBasicService.getInstance();
    const initialCount = first.snapshot().count;
    const context = await compile([SingletonBasicModule]);
    const second = context.get(SingletonBasicService);
    expect(second).toBe(first);
    second.increment();
    expect(first.snapshot().count).toBe(initialCount + 1);
  });

  it('medium shares state between consumers and isolates independent containers', async () => {
    const first = await compile([SingletonMediumModule]);
    const second = await compile([SingletonMediumModule]);
    const result = first.get(CounterWriter).increment();
    expect(first.get(CounterReader).read()).toEqual(result);
    expect(result.count).toBe(1);
    expect(first.get(SingletonMediumService)).not.toBe(
      second.get(SingletonMediumService),
    );
    expect(second.get(CounterReader).read().count).toBe(0);
  });

  it('advanced aliases one cache while isolating independent containers', async () => {
    const first = await compile([
      SingletonAdvancedModule.register({ ttlMs: 1000 }),
    ]);
    const second = await compile([
      SingletonAdvancedModule.register({ ttlMs: 1000 }),
    ]);
    const cache = first.get(SingletonAdvancedCache);
    expect(first.get(SINGLETON_CACHE)).toBe(cache);
    cache.set('example', 'shared');
    expect(
      first.get<SingletonAdvancedCache>(SINGLETON_CACHE).get('example'),
    ).toBe('shared');
    expect(second.get(SingletonAdvancedCache).get('example')).toBeUndefined();
  });

  it('advanced expires entries at the TTL boundary and resets TTL on overwrite', async () => {
    const context = await compile([
      SingletonAdvancedModule.register({ ttlMs: 10 }),
    ]);
    const cache = context.get(SingletonAdvancedCache);
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    cache.set('initial', 'first');
    cache.set('updated', 'before');
    now.mockReturnValue(1005);
    cache.set('updated', 'after');
    now.mockReturnValue(1010);
    expect(cache.get('initial')).toBeUndefined();
    expect(cache.get('updated')).toBe('after');
    now.mockReturnValue(1015);
    expect(cache.get('updated')).toBeUndefined();
  });

  it('advanced clears its state when its container closes', async () => {
    const context = await Test.createTestingModule({
      imports: [SingletonAdvancedModule.register()],
    }).compile();
    const cache = context.get(SingletonAdvancedCache);
    cache.set('key', 'value');
    await context.close();
    expect(cache.get('key')).toBeUndefined();
  });

  it.each([0, -1, 1.5, NaN, Infinity])(
    'advanced rejects invalid ttlMs=%s',
    (ttlMs) => {
      expect(() => SingletonAdvancedModule.register({ ttlMs })).toThrow(
        RangeError,
      );
    },
  );
});
