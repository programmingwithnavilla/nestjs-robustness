# Event در کلاس و کل اپلیکیشن NestJS

Event یعنی «یک اتفاق افتاد»؛ مثلاً `order.created` یعنی «سفارش ساخته شد». منتشرکننده، نام اتفاق و دادهٔ آن را اعلام می‌کند و شنونده‌ها واکنش نشان می‌دهند. در نمونهٔ سراسری، سرویس سفارش لازم نیست سرویس اعلان یا گزارش را بشناسد.

این نمونه ساخت سفارش، ثبت گزارش و ارسال اعلان را با شناسهٔ تصادفی و لاگ شبیه‌سازی می‌کند؛ دیتابیس و ارسال واقعی پیام ندارد.

## سه قسمت یک event

| بخش      | در این مثال                        | وظیفه                              |
| -------- | ---------------------------------- | ---------------------------------- |
| نام      | `order.created`                    | مشخص می‌کند چه اتفاقی افتاده است   |
| payload  | `OrderCreatedEvent`                | دادهٔ اتفاق: `orderId` و `product` |
| listener | تابع ثبت‌شده با `on` یا `@OnEvent` | به اتفاق واکنش نشان می‌دهد         |

کلاس `OrderCreatedEvent` فقط ظرف داده است. `new OrderCreatedEvent(...)` به‌تنهایی چیزی منتشر نمی‌کند؛ انتشار با `emit` یا `emitAsync` انجام می‌شود.

## ۱. event داخل یک کلاس

فایل `class-orders.service.ts` را ببین. این سرویس emitter خودش را می‌سازد:

```ts
private readonly events = new EventEmitter<{
  'order.created': [event: OrderCreatedEvent];
}>();
```

در constructor، شنونده را یک بار ثبت می‌کنیم:

```ts
this.events.on(ORDER_CREATED, (event) => {
  this.logger.log(`[class] audit: ${event.orderId}`);
});
```

در متد `create`، بعد از ساخت سفارش شبیه‌سازی‌شده، اتفاق را اعلام می‌کنیم:

```ts
this.events.emit(ORDER_CREATED, event);
```

جریان اجرا:

```text
HTTP → ClassOrdersService.create()
       → emitter خصوصی → شنوندهٔ audit همان نمونه
```

`on` یعنی «هر وقت این اتفاق روی همین emitter افتاد، این تابع را صدا بزن». `emit` یعنی «این اتفاق الان روی این emitter افتاد».

شنونده‌های `@OnEvent('order.created')` نمونهٔ سراسری، این event محلی را نمی‌گیرند؛ با اینکه نام event یکی است، emitterها جدا هستند.

سرویس Nest با scope پیش‌فرض singleton است؛ بنابراین emitter خصوصی‌اش بین درخواست‌های همین سرویس باقی می‌ماند. اگر دو نمونهٔ مستقل از `ClassOrdersService` بسازی، هرکدام emitter خودش را دارد. محدوده را **نمونهٔ emitter** تعیین می‌کند؛ اگر همان emitter را به کلاس دیگری بدهی، آن کلاس هم می‌تواند گوش بدهد.

listener را در هر درخواست دوباره ثبت نکن؛ وگرنه با درخواست‌های بعدی چند بار اجرا می‌شود. این مثال آن را در constructor ثبت می‌کند و هنگام بسته‌شدن ماژول پاک می‌کند. برای حذف یک listener مشخص می‌توان از `off(eventName, handler)` و برای شنیدن فقط یک بار از `once` استفاده کرد.

اگر فقط یک واکنش داخلی ساده داری، فراخوانی مستقیم متد هم کافی است. event محلی وقتی مفیدتر است که یک کلاس چند واکنش یا مصرف‌کنندهٔ قابل تغییر داشته باشد.

## ۲. event در کل اپلیکیشن

پکیج `@nestjs/event-emitter` به پروژه اضافه شده است. در `app.module.ts` یک بار bus مشترک راه‌اندازی می‌شود:

```ts
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [EventEmitterModule.forRoot(), EventsModule],
})
export class AppModule {}
```

این کد بخش مربوط به event از ماژول ریشه را نشان می‌دهد؛ بقیهٔ ماژول‌های پروژه هم در فایل اصلی موجودند. ماژول event به‌صورت پیش‌فرض global است، پس سرویس‌های ماژول‌های مختلف می‌توانند همان `EventEmitter2` را از DI بگیرند.

در `application-orders.service.ts` به‌جای ساختن emitter جدید، bus مشترک را تزریق می‌کنیم:

```ts
constructor(
  @Inject(EventEmitter2) private readonly events: EventEmitter2,
) {}

// داخل create:
await this.events.emitAsync(ORDER_CREATED, event);
```

در ماژول اعلان، شنوندهٔ مستقل داریم:

```ts
@OnEvent(ORDER_CREATED, { suppressErrors: false })
async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
  await setImmediate(); // شبیه‌سازی عملیات async
  this.logger.log(`[application] notification: ${event.orderId}`);
}
```

ماژول گزارش هم با همان `@OnEvent` گوش می‌دهد. هر شنونده باید provider یک ماژول ثبت‌شده در برنامه باشد؛ نوشتن decorator روی کلاسی که Nest آن را بارگذاری نکرده کافی نیست. در این مثال `OrderNotificationsModule` و `OrderAuditModule` از طریق `EventsModule` بارگذاری می‌شوند.

```text
HTTP → ApplicationOrdersService.create()
       → EventEmitter2 مشترک
           ├─ OrderNotificationsModule → اعلان شبیه‌سازی‌شده
           └─ OrderAuditModule         → گزارش شبیه‌سازی‌شده
```

سرویس سفارش فقط bus و قرارداد event را می‌شناسد. برای افزودن یک واکنش جدید مثل آمار، می‌توان provider جدیدی با `@OnEvent(ORDER_CREATED)` ثبت کرد و سرویس سفارش را تغییر نداد.

## ۳. خودت امتحان کن

از ریشهٔ پروژه:

```sh
npm run start:dev
```

در PowerShell برای نمونهٔ محلی:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/events/class/orders -ContentType 'application/json' -Body '{"product":"book"}'
```

پاسخ دارای `orderId` و `product` است. در ترمینال سرور، به‌ترتیب این دو پیام را می‌بینی؛ شناسهٔ واقعی به‌جای `<id>` قرار می‌گیرد:

```text
[class] order.created: <id>
[class] audit: <id>
```

حالا نمونهٔ سراسری را اجرا کن:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/events/application/orders -ContentType 'application/json' -Body '{"product":"book"}'
```

در ترمینال سرور:

```text
[application] order.created: <id>
[application] audit: <id>
[application] notification: <id>
```

اعلان بعد از `await setImmediate()` لاگ می‌شود. پاسخ HTTP این نمونه تا تکمیل هر دو listener منتظر می‌ماند؛ ترتیب اجرای عملیات چند listener را به‌عنوان قرارداد کسب‌وکار در نظر نگیر.

هر درخواست شناسهٔ تازه دارد. چند بار درخواست بفرست؛ برای هر شناسه، هر شنونده فقط یک بار واکنش نشان می‌دهد. `product` باید رشته‌ای با حداقل یک کاراکتر غیرسفید و حداکثر ۱۰۰ کاراکتر باشد؛ فیلد اضافی پذیرفته نمی‌شود.

## ۴. emit با emitAsync چه فرقی دارد؟

| روش                                     | رفتار                                                         |
| --------------------------------------- | ------------------------------------------------------------- |
| `events.on(name, handler)`              | ثبت شنونده روی همان emitter                                   |
| `events.emit(name, payload)`            | فراخوانی شنونده‌ها؛ منتظر تکمیل Promise آن‌ها نمی‌ماند        |
| `await events.emitAsync(name, payload)` | قابلیت EventEmitter2 برای انتظار Promise شنونده‌ها            |
| `@OnEvent(name)`                        | ثبت خودکار متد یک provider روی bus مشترک Nest هنگام bootstrap |

event الزاماً async نیست. `EventEmitter` استاندارد Node شنونده‌ها را به‌صورت synchronous صدا می‌زند. اگر شنونده async باشد، `emit()` تکمیل کار پس از `await` را انتظار نمی‌کشد؛ حتی `await events.emit(...)` هم این موضوع را حل نمی‌کند چون خروجی آن Promise شنونده‌ها نیست.

در نمونهٔ سراسری، `suppressErrors: false` گذاشته‌ایم تا خطای listener از طریق `emitAsync` به درخواست برسد؛ پیش‌فرض Nest خطا را لاگ و سرکوب می‌کند. این انتظار، تراکنش ایجاد نمی‌کند: شکست یک listener، اثر listenerهای دیگر را خودکار برنمی‌گرداند.

## محدودهٔ «کل اپلیکیشن»

منظور، همان Nest application با همان emitter در حافظه است. این bus پیام‌ها را بین workerها، containerهای مستقل یا چند سرور جابه‌جا نمی‌کند و ذخیره، retry و تضمین تحویل ندارد. برای پیام‌رسانی بین فرایندها باید از زیرساختی مانند message broker استفاده شود.

شنونده‌های `@OnEvent` در مرحلهٔ bootstrap ثبت می‌شوند؛ event را در constructor منتشر نکن. در این مثال، event پس از بالا آمدن برنامه و دریافت HTTP منتشر می‌شود.

## فایل‌ها و بررسی

برای دنبال کردن کد، به‌ترتیب `events.controller.ts`، `class-orders.service.ts`، `app.module.ts` در پوشهٔ والد، `application-orders.service.ts` و دو فایل `*.listener.ts` را بخوان.

```sh
npm run test:e2e -- test/events.e2e-spec.ts
npm run build
```

منابع: [رویدادها در NestJS](https://docs.nestjs.com/techniques/events)، [EventEmitter در Node.js](https://nodejs.org/api/events.html)، [EventEmitter2 و emitAsync](https://github.com/EventEmitter2/EventEmitter2#emitteremitasyncevent--arg1-arg2-)
