import { Inject, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export const SINGLETON_CACHE_OPTIONS = Symbol('SINGLETON_CACHE_OPTIONS');
export const SINGLETON_CACHE = Symbol('SINGLETON_CACHE');

export interface SingletonCacheOptions {
  readonly ttlMs: number;
}

export interface SingletonCache {
  readonly instanceId: string;
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

@Injectable()
export class SingletonAdvancedCache implements SingletonCache, OnModuleDestroy {
  readonly instanceId = randomUUID();
  private readonly entries = new Map<
    string,
    { value: string; expiresAt: number }
  >();

  constructor(
    @Inject(SINGLETON_CACHE_OPTIONS)
    private readonly options: SingletonCacheOptions,
  ) {}

  get(key: string): string | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (Date.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: string): void {
    this.entries.set(key, {
      value,
      expiresAt: Date.now() + this.options.ttlMs,
    });
  }

  onModuleDestroy(): void {
    this.entries.clear();
  }
}
