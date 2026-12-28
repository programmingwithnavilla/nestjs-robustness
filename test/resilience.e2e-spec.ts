import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { setTimeout as sleep } from 'node:timers/promises';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('Resilience endpoints', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('validates form data and reports its violations', async () => {
    const api = request(app.getHttpServer());
    await api
      .post('/resilience/validation')
      .send({ name: 'Example', age: 18 })
      .expect(200)
      .expect({ valid: true });
    const invalid = await api
      .post('/resilience/validation')
      .send({ name: '', age: -1 })
      .expect(400);
    expect(invalid.body.violations).toHaveLength(2);
  });

  it('maps classified exceptions to an HTTP response', async () => {
    const api = request(app.getHttpServer());
    await api
      .get('/resilience/exception-handling?fail=false')
      .expect(200)
      .expect({ status: 'ok' });
    const response = await api
      .get('/resilience/exception-handling?fail=true')
      .expect(503);
    expect(response.body.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('times out operations exceeding their configured deadline', async () => {
    const api = request(app.getHttpServer());
    await api.get('/resilience/timeout?delayMs=0&timeoutMs=250').expect(200);
    await api.get('/resilience/timeout?delayMs=100&timeoutMs=20').expect(504);
    await api.get('/resilience/timeout?delayMs=invalid').expect(400);
  });

  it('retries temporary failures with backoff and exposes the attempts', async () => {
    const api = request(app.getHttpServer());
    const response = await api
      .get('/resilience/retry?failures=2&maxAttempts=3')
      .expect(200);
    expect(response.body).toMatchObject({
      status: 'succeeded',
      attempts: 3,
      retryDelaysMs: [5, 10],
    });
    await api.get('/resilience/retry?failures=4&maxAttempts=3').expect(503);
  });

  it('opens the circuit, rejects admission and recovers after the open duration', async () => {
    const api = request(app.getHttpServer());
    await api
      .get('/resilience/circuit-breaker')
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe('Closed');
      });
    await api.post('/resilience/circuit-breaker').expect(200);
    await api.post('/resilience/circuit-breaker?fail=invalid').expect(400);

    for (let attempt = 0; attempt < 3; attempt++) {
      await api.post('/resilience/circuit-breaker?fail=true').expect(502);
    }
    const response = await api.get('/resilience/circuit-breaker').expect(200);
    expect(response.body.status).toBe('Open');
    await api.post('/resilience/circuit-breaker').expect(503);

    expect(response.body.retryAfterMs).toBeGreaterThan(0);
    await sleep(response.body.retryAfterMs + 20);
    const recovered = await api.post('/resilience/circuit-breaker').expect(200);
    expect(recovered.body.circuit).toMatchObject({
      status: 'Closed',
      failureCount: 0,
    });
  });

  it('calculates exponentially increasing delays up to the cap', async () => {
    const response = await request(app.getHttpServer())
      .get('/resilience/exponential-backoff?attempts=5&jitter=none')
      .expect(200);
    expect(response.body.delaysMs).toEqual([100, 200, 400, 800, 1000]);
  });

  it('serves fallback data after a primary failure', async () => {
    const api = request(app.getHttpServer());
    await api
      .get('/resilience/fallback?fail=false')
      .expect(200)
      .expect({ source: 'primary', value: 'live data' });
    await api
      .get('/resilience/fallback?fail=true')
      .expect(200)
      .expect({ source: 'fallback', value: 'cached data' });
  });

  it('rejects requests exceeding the shared rate limit', async () => {
    const api = request(app.getHttpServer());
    await api.get('/resilience/rate-limiting?cost=3').expect(200);
    const response = await api
      .get('/resilience/rate-limiting?cost=3')
      .expect(429);
    expect(response.body.retryAfterMs).toBeGreaterThan(0);
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('reports readiness and returns 503 when a dependency is unhealthy', async () => {
    const api = request(app.getHttpServer());
    const healthy = await api.get('/resilience/health-check').expect(200);
    expect(healthy.body.status).toBe('healthy');
    const unhealthy = await api
      .get('/resilience/health-check?scope=readiness&dependencyHealthy=false')
      .expect(503);
    expect(unhealthy.body.status).toBe('unhealthy');
    const liveness = await api
      .get('/resilience/health-check?scope=liveness&dependencyHealthy=false')
      .expect(200);
    expect(liveness.body.checks).toMatchObject([
      { name: 'process', status: 'healthy' },
    ]);
  });

  it('runs graceful shutdown and timeout demonstrations', async () => {
    const api = request(app.getHttpServer());
    const graceful = await api.get('/resilience/graceful-shutdown').expect(200);
    expect(graceful.body).toMatchObject({
      workOutcome: 'completed',
      shutdownOutcome: { status: 'completed' },
      admissionOutcome: 'rejected',
      finalState: { status: 'Closed', activeCount: 0 },
    });
    const forced = await api
      .get('/resilience/graceful-shutdown?forceTimeout=true')
      .expect(200);
    expect(forced.body).toMatchObject({
      workOutcome: 'aborted',
      shutdownOutcome: { status: 'timed-out', activeCount: 1 },
      finalState: { status: 'Closed', activeCount: 0 },
    });
  });

  it('limits concurrent bulkhead operations and rejects overflow', async () => {
    const api = request(app.getHttpServer());
    const admitted = await api.get('/resilience/bulkhead').expect(200);
    expect(admitted.body.results).toEqual([
      { id: 'first', status: 'completed' },
      { id: 'second', status: 'completed' },
      { id: 'third', status: 'rejected', reason: 'capacity' },
    ]);
    const timedOut = await api
      .get('/resilience/bulkhead?queueTimeout=true')
      .expect(200);
    expect(timedOut.body.results[1]).toEqual({
      id: 'second',
      status: 'timed-out',
      timeoutMs: 50,
    });
  });

  it('blocks producers until capacity becomes available and drains in order', async () => {
    const response = await request(app.getHttpServer())
      .get('/resilience/backpressure')
      .expect(200);
    expect(response.body).toMatchObject({
      whileWaiting: { bufferedCount: 1, pendingProducers: 1 },
      overflowOutcome: { status: 'rejected', participant: 'producer' },
      consumed: ['first', 'second'],
      finalState: { bufferedCount: 0, closed: true },
    });
  });

  it('sheds excess work while preserving critical capacity', async () => {
    const api = request(app.getHttpServer());
    const admitted = await api.get('/resilience/load-shedding').expect(200);
    expect(admitted.body.results).toMatchObject([
      { id: 'normal-1', status: 'completed' },
      { id: 'normal-2', status: 'rejected', reason: 'reserved-capacity' },
      { id: 'critical-1', status: 'completed' },
      { id: 'critical-2', status: 'rejected', reason: 'capacity' },
    ]);
    const shedding = await api
      .get('/resilience/load-shedding?shedNormal=true')
      .expect(200);
    expect(shedding.body.results).toMatchObject([
      { id: 'normal-1', status: 'rejected', reason: 'policy' },
      { id: 'normal-2', status: 'rejected', reason: 'policy' },
      { id: 'critical-1', status: 'completed' },
      { id: 'critical-2', status: 'completed' },
    ]);
  });

  it('replays a successful request with the same idempotency key and rejects conflicts', async () => {
    const api = request(app.getHttpServer());
    const key = 'demo-key';
    const [first, replay] = await Promise.all([
      api
        .post('/resilience/idempotency')
        .set('Idempotency-Key', key)
        .send({ value: 'example' })
        .expect(200),
      api
        .post('/resilience/idempotency')
        .set('Idempotency-Key', key)
        .send({ value: 'example' })
        .expect(200),
    ]);
    expect(replay.body).toEqual(first.body);
    await api
      .get('/resilience/idempotency')
      .expect(200)
      .expect({ executedOperations: 1 });
    await api
      .post('/resilience/idempotency')
      .set('Idempotency-Key', key)
      .send({ value: 'different' })
      .expect(409);
  });

  it('retains failed redrives and removes a successfully redriven message', async () => {
    const api = request(app.getHttpServer());
    const captured = await api
      .post('/resilience/dead-letter-queue')
      .send({ message: 'example' })
      .expect(201);
    const id = captured.body.id;
    expect(typeof id).toBe('string');
    await api
      .post(`/resilience/dead-letter-queue/${id}/redrive?fail=true`)
      .expect(503);
    const retained = await api
      .get(`/resilience/dead-letter-queue/${id}`)
      .expect(200);
    expect(retained.body.redriveAttempts).toBe(1);
    await api.post(`/resilience/dead-letter-queue/${id}/redrive`).expect(200);
    await api.get(`/resilience/dead-letter-queue/${id}`).expect(404);
  });

  it('degrades to an available tier and reports total unavailability', async () => {
    const api = request(app.getHttpServer());
    const degraded = await api
      .get('/resilience/graceful-degradation?mode=reduced')
      .expect(200);
    expect(degraded.body).toMatchObject({ tier: 'reduced', degraded: true });
    await api
      .get('/resilience/graceful-degradation?mode=unavailable')
      .expect(503);
  });

  it('injects chaos only in the selected demo scope', async () => {
    const api = request(app.getHttpServer());
    await api.get('/resilience/chaos-testing').expect(200);
    await api.get('/resilience/chaos-testing?fault=failure').expect(503);
    await api
      .get('/resilience/chaos-testing?fault=failure&scope=unaffected')
      .expect(200);
  });
});
