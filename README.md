# dotin-test

پروژه پایه NestJS با TypeScript، ساختار ESM و تست‌های Vitest.

## پیش‌نیاز

Node.js نسخه 22.22.3 یا بالاتر در شاخه 22، نسخه 24.15 یا بالاتر در شاخه 24، یا نسخه 26 و npm نسخه 11 یا بالاتر.

## اجرا

```sh
npm install
npm run start:dev
```

آدرس پیش‌فرض: http://localhost:3000

درخواست `GET /` پاسخ `Hello World!` برمی‌گرداند. پورت با متغیر محیطی `PORT` قابل تنظیم است؛ پیش‌فرض 3000 است.

## بررسی و ساخت

```sh
npm run build
npm test
npm run test:e2e
npm run lint
```

## اجرای نسخه ساخته‌شده

```sh
npm run build
npm run start:prod
```

## ساختار

- `src/main.ts`: راه‌اندازی برنامه
- `src/app.module.ts`: ماژول اصلی
- `src/app.controller.ts`: مسیر HTTP نمونه
- `src/app.service.ts`: سرویس نمونه
- `src/app.controller.spec.ts`: تست واحد
- `test/app.e2e-spec.ts`: تست HTTP

مستندات: https://docs.nestjs.com/first-steps

## نمونه‌های Singleton و Strategy

شش ماژول مستقل در `src/patterns` قرار دارد و از طریق `PatternsModule` در برنامه فعال است:

| پترن      | basic                          | medium                             | advanced                            |
| --------- | ------------------------------ | ---------------------------------- | ----------------------------------- |
| Singleton | نمونه مشترک با `getInstance()` | سرویس مشترک بین دو مصرف‌کننده Nest | کش قابل تنظیم با TTL و lifecycle    |
| Strategy  | Context و تعویض الگوریتم       | تزریق استراتژی‌ها با Nest DI       | رجیستری قابل گسترش با DynamicModule |

راهنمای ساختار، APIها و افزودن استراتژی: [مستندات پترن‌ها](src/patterns/README.md).

## نمونهٔ Event در کلاس و کل اپلیکیشن

دو نمونهٔ قابل اجرا با `POST /events/class/orders` و `POST /events/application/orders` و ورودی `{"product":"book"}` اضافه شده‌اند. اولی emitter خصوصی دارد؛ دومی دو شنونده در ماژول‌های جدا را با bus مشترک Nest خبر می‌کند. واکنش‌ها در ترمینال سرور لاگ می‌شوند.

توضیح قدم‌به‌قدم، دستورات PowerShell و تفاوت `emit` با `emitAsync`: [راهنمای eventها](src/events/README.md).
