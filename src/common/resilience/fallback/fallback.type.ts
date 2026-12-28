export interface FallbackOptions {
  readonly shouldFallback: (error: unknown) => boolean;
}

export type FallbackOperation<T> = (error: unknown) => T | Promise<T>;
