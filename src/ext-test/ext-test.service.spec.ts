import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ExtTestService,
  RetryTimeoutError,
  UpstreamHttpError,
  type RetryOptions,
} from './ext-test.service.js';

const users = [
  { id: 1, username: 'test', email: 'test@example.com', password: 'example' },
];
const fastPolicy: RetryOptions = {
  baseDelayMs: 0,
  maxDelayMs: 0,
  attemptTimeoutMs: 500,
  totalTimeoutMs: 2_000,
};

describe('ExtTestService retry policy', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let service: ExtTestService;
  let retryEvents: Record<string, unknown>[];

  beforeEach(() => {
    service = new ExtTestService();
    retryEvents = [];
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(
      (message: unknown) => {
        retryEvents.push(message as Record<string, unknown>);
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns a valid response after one request and clears its timers', async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue(Response.json(users));

    await expect(service.getUserList()).resolves.toEqual(users);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'https://fakestoreapi.com/users',
      { signal: expect.any(AbortSignal) },
    );
    expect(retryEvents).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('recovers on the third request using a fresh signal each time', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(Response.json(users));

    await expect(service.getUserList(fastPolicy)).resolves.toEqual(users);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const signals = fetchMock.mock.calls.map(([, options]) => options?.signal);
    expect(new Set(signals).size).toBe(3);
    expect(retryEvents).toHaveLength(2);
  });

  it('includes the first request in maxAttempts and preserves the last error', async () => {
    const failures = [1, 2, 3].map(
      (attempt) =>
        new TypeError(`Network failure ${attempt}`, {
          cause: Object.assign(new Error('reset'), { code: 'ECONNRESET' }),
        }),
    );
    for (const failure of failures) fetchMock.mockRejectedValueOnce(failure);

    await expect(service.getUserList(fastPolicy)).rejects.toBe(failures[2]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(retryEvents).toHaveLength(2);
  });

  it('supports a one-attempt budget without scheduling a retry', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 503 }));

    await expect(
      service.getUserList({ ...fastPolicy, maxAttempts: 1 }),
    ).rejects.toMatchObject({ status: 503 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(retryEvents).toEqual([]);
  });

  it.each([400, 401, 403, 404, 422, 501])(
    'does not retry permanent HTTP %i failures',
    async (status) => {
      fetchMock.mockResolvedValue(new Response('{}', { status }));

      await expect(service.getUserList(fastPolicy)).rejects.toMatchObject({
        name: 'UpstreamHttpError',
        status,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([408, 429, 500, 502, 503, 504])(
    'retries transient HTTP %i failures',
    async (status) => {
      fetchMock
        .mockResolvedValueOnce(new Response('{}', { status }))
        .mockResolvedValueOnce(Response.json(users));

      await expect(service.getUserList(fastPolicy)).resolves.toEqual(users);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it('does not retry certificate failures', async () => {
    const failure = new TypeError('fetch failed', {
      cause: Object.assign(new Error('invalid certificate'), {
        code: 'CERT_HAS_EXPIRED',
      }),
    });
    fetchMock.mockRejectedValue(failure);

    await expect(service.getUserList(fastPolicy)).rejects.toBe(failure);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not retry malformed JSON', async () => {
    fetchMock.mockResolvedValue(new Response('invalid-json'));

    await expect(service.getUserList(fastPolicy)).rejects.toBeInstanceOf(
      SyntaxError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { value: { message: 'not a list' } },
    { value: [{ id: 1 }] },
    { value: [null] },
  ])(
    'rejects invalid response data without retrying: $value',
    async ({ value }) => {
      fetchMock.mockResolvedValue(Response.json(value));

      await expect(service.getUserList(fastPolicy)).rejects.toThrow(
        'invalid user list',
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it('releases an unread error body without hiding the HTTP failure', async () => {
    const response = new Response('{}', { status: 503 });
    const cancel = vi
      .spyOn(response.body!, 'cancel')
      .mockRejectedValue(new Error('cleanup failed'));
    fetchMock.mockResolvedValue(response);

    await expect(
      service.getUserList({ ...fastPolicy, maxAttempts: 1 }),
    ).rejects.toBeInstanceOf(UpstreamHttpError);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('uses capped exponential backoff with full jitter', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let calls = 0;
    fetchMock.mockImplementation(async () => {
      calls += 1;
      return calls < 4
        ? new Response('{}', { status: 503 })
        : Response.json(users);
    });

    await expect(
      service.getUserList({
        ...fastPolicy,
        maxAttempts: 4,
        baseDelayMs: 20,
        maxDelayMs: 30,
      }),
    ).resolves.toEqual(users);

    expect(retryEvents.map((event) => event.delayMs)).toEqual([10, 15, 15]);
  });

  it.each(['seconds', 'date'] as const)(
    'honors Retry-After expressed as %s',
    async (format) => {
      const now = Date.UTC(2026, 10, 22);
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const header =
        format === 'seconds' ? '1' : new Date(now + 1_000).toUTCString();
      fetchMock
        .mockResolvedValueOnce(
          new Response('{}', {
            status: 429,
            headers: { 'retry-after': header },
          }),
        )
        .mockResolvedValueOnce(Response.json(users));
      const started = performance.now();

      await expect(service.getUserList(fastPolicy)).resolves.toEqual(users);

      expect(retryEvents[0]?.delayMs).toBe(1_000);
      expect(performance.now() - started).toBeGreaterThanOrEqual(980);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it.each(['invalid', '-1', '1.5'])(
    'ignores malformed Retry-After %s',
    async (header) => {
      fetchMock
        .mockResolvedValueOnce(
          new Response('{}', {
            status: 503,
            headers: { 'retry-after': header },
          }),
        )
        .mockResolvedValueOnce(Response.json(users));

      await expect(service.getUserList(fastPolicy)).resolves.toEqual(users);
      expect(retryEvents[0]?.delayMs).toBe(0);
    },
  );

  it.each(['60', '9'.repeat(400)])(
    'does not retry early when Retry-After exceeds the total budget',
    async (header) => {
      fetchMock.mockResolvedValue(
        new Response('{}', {
          status: 503,
          headers: { 'retry-after': header },
        }),
      );

      await expect(service.getUserList(fastPolicy)).rejects.toMatchObject({
        status: 503,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(retryEvents).toEqual([]);
    },
  );

  it('aborts a stalled attempt and recovers with a fresh request', async () => {
    let firstSignal: AbortSignal | undefined;
    fetchMock
      .mockImplementationOnce((_url, options) => {
        firstSignal = options?.signal ?? undefined;
        return new Promise<Response>(() => undefined);
      })
      .mockResolvedValueOnce(Response.json(users));

    await expect(
      service.getUserList({ ...fastPolicy, attemptTimeoutMs: 30 }),
    ).resolves.toEqual(users);

    expect(firstSignal?.aborted).toBe(true);
    expect(firstSignal?.reason).toMatchObject({ scope: 'attempt' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('covers body parsing with the attempt timeout', async () => {
    const response = Response.json(users);
    vi.spyOn(response, 'json').mockReturnValue(new Promise(() => undefined));
    fetchMock.mockResolvedValue(response);

    await expect(
      service.getUserList({
        ...fastPolicy,
        maxAttempts: 1,
        attemptTimeoutMs: 30,
      }),
    ).rejects.toMatchObject({ name: 'RetryTimeoutError', scope: 'attempt' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('checks elapsed attempt time even before the timeout callback runs', async () => {
    const realNow = performance.now.bind(performance);
    let elapsed = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => realNow() + elapsed);
    const response = Response.json(users);
    vi.spyOn(response, 'json').mockImplementation(async () => {
      elapsed = 100;
      return users;
    });
    fetchMock.mockResolvedValue(response);

    await expect(
      service.getUserList({
        ...fastPolicy,
        maxAttempts: 1,
        attemptTimeoutMs: 30,
      }),
    ).rejects.toMatchObject({ name: 'RetryTimeoutError', scope: 'attempt' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('enforces the total deadline across backoff and a stalled request', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    let stalledSignal: AbortSignal | undefined;
    fetchMock
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockImplementationOnce((_url, options) => {
        stalledSignal = options?.signal ?? undefined;
        return new Promise<Response>(() => undefined);
      });

    await expect(
      service.getUserList({
        ...fastPolicy,
        totalTimeoutMs: 250,
        baseDelayMs: 20,
        maxDelayMs: 20,
      }),
    ).rejects.toMatchObject({ name: 'RetryTimeoutError', scope: 'total' });

    expect(stalledSignal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects a pre-aborted request without calling fetch', async () => {
    const controller = new AbortController();
    const reason = new Error('cancelled by caller');
    controller.abort(reason);

    await expect(
      service.getUserList({ ...fastPolicy, signal: controller.signal }),
    ).rejects.toBe(reason);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cancels backoff immediately without starting another request', async () => {
    const controller = new AbortController();
    const reason = new Error('cancelled while waiting');
    let notifyRetry: () => void = () => undefined;
    const retryStarted = new Promise<void>((resolve) => {
      notifyRetry = resolve;
    });
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(notifyRetry);
    fetchMock.mockResolvedValue(
      new Response('{}', { status: 503, headers: { 'retry-after': '1' } }),
    );
    const outcome = service
      .getUserList({ ...fastPolicy, signal: controller.signal })
      .catch((error: unknown) => error);

    await retryStarted;
    controller.abort(reason);

    expect(await outcome).toBe(reason);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('isolates cancellation between concurrent calls', async () => {
    const controller = new AbortController();
    const reason = new Error('cancel first request only');
    let firstSignal: AbortSignal | undefined;
    let secondSignal: AbortSignal | undefined;
    fetchMock
      .mockImplementationOnce((_url, options) => {
        firstSignal = options?.signal ?? undefined;
        return new Promise<Response>(() => undefined);
      })
      .mockImplementationOnce(async (_url, options) => {
        secondSignal = options?.signal ?? undefined;
        return Response.json(users);
      });
    const firstOutcome = service
      .getUserList({ ...fastPolicy, signal: controller.signal })
      .catch((error: unknown) => error);

    await expect(service.getUserList(fastPolicy)).resolves.toEqual(users);
    controller.abort(reason);

    expect(await firstOutcome).toBe(reason);
    expect(firstSignal?.aborted).toBe(true);
    expect(secondSignal?.aborted).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('handles rejection from a timed-out operation after the caller has returned', async () => {
    let rejectFetch: (error: Error) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise<Response>((_, reject) => {
        rejectFetch = reject;
      }),
    );

    await expect(
      service.getUserList({
        ...fastPolicy,
        maxAttempts: 1,
        attemptTimeoutMs: 30,
      }),
    ).rejects.toBeInstanceOf(RetryTimeoutError);
    rejectFetch(new Error('late rejection'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each<RetryOptions>([
    { maxAttempts: 0 },
    { maxAttempts: 1.5 },
    { maxAttempts: Number.NaN },
    { maxAttempts: Number.POSITIVE_INFINITY },
    { attemptTimeoutMs: 0 },
    { totalTimeoutMs: 0 },
    { baseDelayMs: -1 },
    { maxDelayMs: 2 ** 31 },
    { baseDelayMs: 10, maxDelayMs: 5 },
  ])('validates retry options before I/O: %j', async (options) => {
    await expect(service.getUserList(options)).rejects.toBeInstanceOf(
      RangeError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
