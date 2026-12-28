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

## الگوهای Resilience

الگوها در `src/common/resilience` قرار دارند و از طریق `ResilienceModule` قابل آزمایش هستند. [راهنمای endpointها](src/resilience/README.md).
