import { Logger, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { EventsModule } from '../src/events/events.module.js';
import { ApplicationOrdersService } from '../src/events/application-orders.service.js';
import { ORDER_CREATED } from '../src/events/order-created.event.js';

describe('Class-local and application events (HTTP)', () => {
  const apps: INestApplication<App>[] = [];

  async function createApp() {
    const context = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot(), EventsModule],
    }).compile();
    const app = context.createNestApplication<App>();
    apps.push(app);
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const bus = context.get(EventEmitter2);
    const published = vi.fn();
    bus.on(ORDER_CREATED, published);
    return { app, published, bus };
  }

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
    vi.restoreAllMocks();
  });

  it('keeps a class event inside its own emitter despite the same event name', async () => {
    const { app, published } = await createApp();

    const result = await request(app.getHttpServer())
      .post('/events/class/orders')
      .send({ product: 'Keyboard' })
      .expect(201);

    expect(result.body.orderId).toEqual(expect.any(String));
    expect(result.body.orderId).not.toBe('');
    expect(result.body.product).toBe('Keyboard');
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      `[class] order.created: ${result.body.orderId}`,
    );
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      `[class] audit: ${result.body.orderId}`,
    );
    expect(Logger.prototype.log).not.toHaveBeenCalledWith(
      `[application] notification: ${result.body.orderId}`,
    );
    expect(Logger.prototype.log).not.toHaveBeenCalledWith(
      `[application] audit: ${result.body.orderId}`,
    );
    expect(published).not.toHaveBeenCalled();
  });

  it('notifies both other modules and awaits the async notification before responding', async () => {
    const { app, published } = await createApp();

    const result = await request(app.getHttpServer())
      .post('/events/application/orders')
      .send({ product: 'Mouse' })
      .expect(201);

    expect(result.body.orderId).toEqual(expect.any(String));
    expect(result.body.orderId).not.toBe('');
    expect(result.body.product).toBe('Mouse');
    expect(published).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        orderId: result.body.orderId,
        product: 'Mouse',
      }),
    );
    // This log occurs after an awaited setImmediate in the notification handler.
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      `[application] notification: ${result.body.orderId}`,
    );
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      `[application] audit: ${result.body.orderId}`,
    );
    expect(Logger.prototype.log).not.toHaveBeenCalledWith(
      `[class] audit: ${result.body.orderId}`,
    );
  });

  it.each(['class', 'application'])(
    'does not accumulate listeners across repeated %s requests',
    async (scope) => {
      const { app, published } = await createApp();
      for (let index = 0; index < 3; index++) {
        const result = await request(app.getHttpServer())
          .post(`/events/${scope}/orders`)
          .send({ product: `Product ${index}` })
          .expect(201);

        const auditMessages = vi
          .mocked(Logger.prototype.log)
          .mock.calls.filter(
            ([message]) =>
              message === `[${scope}] audit: ${result.body.orderId}`,
          );
        expect(auditMessages).toHaveLength(1);
        if (scope === 'application') {
          expect(
            vi
              .mocked(Logger.prototype.log)
              .mock.calls.filter(
                ([message]) =>
                  message ===
                  `[application] notification: ${result.body.orderId}`,
              ),
          ).toHaveLength(1);
        }
      }
      expect(published).toHaveBeenCalledTimes(scope === 'application' ? 3 : 0);
    },
  );

  it('keeps order creation pending until an async subscriber completes', async () => {
    const { app, bus } = await createApp();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    bus.on(ORDER_CREATED, () => gate);

    let completed = false;
    const creation = app
      .get(ApplicationOrdersService)
      .create({ product: 'Await every subscriber' })
      .then((order) => {
        completed = true;
        return order;
      });

    try {
      await Promise.resolve();
      expect(completed).toBe(false);
    } finally {
      release();
    }
    await expect(creation).resolves.toEqual(
      expect.objectContaining({ product: 'Await every subscriber' }),
    );
    expect(completed).toBe(true);
  });

  it.each(['class', 'application'])(
    'rejects invalid %s requests before publishing an event',
    async (scope) => {
      const { app, published } = await createApp();
      vi.mocked(Logger.prototype.log).mockClear();

      for (const body of [
        {},
        { product: '' },
        { product: '   ' },
        { product: 42 },
        { product: 'x'.repeat(101) },
        { product: 'Mouse', extra: true },
      ]) {
        await request(app.getHttpServer())
          .post(`/events/${scope}/orders`)
          .send(body)
          .expect(400);
      }

      expect(published).not.toHaveBeenCalled();
      expect(Logger.prototype.log).not.toHaveBeenCalled();
    },
  );

  it('isolates application events between independent Nest containers', async () => {
    const first = await createApp();
    const second = await createApp();

    expect(first.bus).not.toBe(second.bus);
    await request(first.app.getHttpServer())
      .post('/events/application/orders')
      .send({ product: 'First application' })
      .expect(201);

    expect(first.published).toHaveBeenCalledTimes(1);
    expect(second.published).not.toHaveBeenCalled();

    await request(second.app.getHttpServer())
      .post('/events/application/orders')
      .send({ product: 'Second application' })
      .expect(201);

    expect(first.published).toHaveBeenCalledTimes(1);
    expect(second.published).toHaveBeenCalledTimes(1);
  });
});
