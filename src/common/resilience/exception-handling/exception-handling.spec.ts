import { describe, expect, it, vi } from 'vitest';
import { HandledExceptionError } from './exception-handling.error.js';
import { ExceptionHandler } from './exception-handling.js';

describe('ExceptionHandler', () => {
  it('returns the result without classifying successful operations', async () => {
    const classify = vi.fn(() => undefined);
    const handler = new ExceptionHandler({ classify });

    await expect(handler.execute(() => Promise.resolve(42))).resolves.toBe(42);
    expect(classify).not.toHaveBeenCalled();
  });

  it('classifies errors while retaining the original cause', async () => {
    const error = new TypeError('Original error');
    const handler = new ExceptionHandler({
      classify: () => ({
        code: 'INVALID_RESPONSE',
        message: 'Invalid response',
      }),
    });

    const result = handler.execute(() => {
      throw error;
    });

    await expect(result).rejects.toBeInstanceOf(HandledExceptionError);
    await expect(result).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      message: 'Invalid response',
      cause: error,
    });
  });

  it('preserves the original rejection when no policy matches', async () => {
    const rejection = { status: 503 };
    const handler = new ExceptionHandler({ classify: () => undefined });

    await expect(handler.execute(() => Promise.reject(rejection))).rejects.toBe(
      rejection,
    );
  });
});
