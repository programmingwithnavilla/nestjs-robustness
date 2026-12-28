import { TimeoutError } from './timeout.error.js';
import type { TimeoutOperation, TimeoutOptions } from './timeout.type.js';

export async function runWithSignal<T>(
  operation: TimeoutOperation<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();

  let onAbort: () => void = () => undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });

  try {
    const result = await Promise.race([
      Promise.resolve().then(() => {
        signal.throwIfAborted();
        return operation(signal);
      }),
      aborted,
    ]);

    signal.throwIfAborted();
    return result;
  } catch (error) {
    signal.throwIfAborted();
    throw error;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

/** Enforces the caller's deadline. Operations must honor the signal to stop their work. */
export async function withTimeout<T>(
  operation: TimeoutOperation<T>,
  options: TimeoutOptions,
): Promise<T> {
  const { timeoutMs, signal: parentSignal } = options;
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 2 ** 31 - 1
  ) {
    throw new RangeError(
      'timeoutMs must be an integer between 1 and 2147483647',
    );
  }

  parentSignal?.throwIfAborted();
  const controller = new AbortController();
  const signal = parentSignal
    ? AbortSignal.any([parentSignal, controller.signal])
    : controller.signal;
  const timeoutError = new TimeoutError(timeoutMs);
  const deadline = performance.now() + timeoutMs;
  const timer = setTimeout(() => controller.abort(timeoutError), timeoutMs);

  const ensureActive = (): void => {
    if (performance.now() >= deadline) {
      controller.abort(timeoutError);
    }
    signal.throwIfAborted();
  };

  try {
    const result = await runWithSignal((operationSignal) => {
      ensureActive();
      return operation(operationSignal);
    }, signal);
    // A busy event loop can settle the operation before running the timer.
    ensureActive();
    return result;
  } catch (error) {
    ensureActive();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
