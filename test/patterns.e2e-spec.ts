import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('Design pattern modules (HTTP)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const context = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = context.createNestApplication();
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
    if (app) await app.close();
  });

  it.each(['basic', 'medium'])(
    'singleton %s shares its counter between read and write endpoints',
    async (level) => {
      const path = `/patterns/singleton/${level}`;
      const before = await request(app.getHttpServer()).get(path).expect(200);
      const updated = await request(app.getHttpServer())
        .post(`${path}/increment`)
        .expect(201);
      const after = await request(app.getHttpServer()).get(path).expect(200);

      expect(updated.body.count).toBe(before.body.count + 1);
      expect(updated.body.instanceId).toBe(before.body.instanceId);
      expect(after.body).toEqual(updated.body);
    },
  );

  it('advanced singleton shares a cache and preserves empty strings', async () => {
    const path = '/patterns/singleton/advanced/example';
    const saved = await request(app.getHttpServer())
      .put(path)
      .send({ value: '' })
      .expect(200);
    const loaded = await request(app.getHttpServer()).get(path).expect(200);
    expect(loaded.body).toEqual(saved.body);
    expect(loaded.body.value).toBe('');
    expect(loaded.body.instanceId).toEqual(expect.any(String));
  });

  it('advanced singleton reports missing keys and validates values', async () => {
    await request(app.getHttpServer())
      .get('/patterns/singleton/advanced/missing')
      .expect(404);
    await request(app.getHttpServer())
      .put('/patterns/singleton/advanced/invalid')
      .send({ value: 123 })
      .expect(400);
    await request(app.getHttpServer())
      .put('/patterns/singleton/advanced/invalid')
      .send({ value: 'valid', extra: true })
      .expect(400);
  });

  it.each(['basic', 'medium', 'advanced'])(
    'strategy %s calculates VIP and regular prices independently',
    async (level) => {
      const path = `/patterns/strategy/${level}/quote`;
      const [vip, regular] = await Promise.all([
        request(app.getHttpServer())
          .post(path)
          .send({ amount: 100, customerType: 'vip' })
          .expect(200),
        request(app.getHttpServer())
          .post(path)
          .send({ amount: 100, customerType: 'regular' })
          .expect(200),
      ]);

      expect(vip.body).toEqual({
        amount: 100,
        customerType: 'vip',
        discount: 20,
        total: 80,
      });
      expect(regular.body.total).toBe(100);
    },
  );

  it.each(['basic', 'medium', 'advanced'])(
    'strategy %s rejects unknown algorithms and invalid requests',
    async (level) => {
      const path = `/patterns/strategy/${level}/quote`;
      for (const body of [
        { amount: 100, customerType: 'unknown' },
        { amount: -1, customerType: 'vip' },
        { amount: '100', customerType: 'vip' },
        { amount: 100, customerType: 'vip', extra: true },
        { amount: 100 },
      ]) {
        await request(app.getHttpServer()).post(path).send(body).expect(400);
      }
    },
  );

  it('advanced strategy exposes registered algorithms', async () => {
    const result = await request(app.getHttpServer())
      .get('/patterns/strategy/advanced/strategies')
      .expect(200);
    expect(result.body).toEqual(['regular', 'vip']);
  });
});
