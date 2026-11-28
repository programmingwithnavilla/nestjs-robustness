# Singleton و Strategy

هر پترن سه ماژول مستقل دارد. هر سطح پوشه، سرویس، کنترلر و ماژول خودش را دارد. `PatternsModule` هر شش سطح را وارد می‌کند و در `AppModule` ثبت شده است. نام استاندارد پترن‌ها در کد `singleton` و `strategy` و نام سطح سوم `advanced` است.

```text
src/patterns/
  patterns.module.ts
  singleton/
    singleton-basic/
    singleton-medium/
    singleton-advanced/
    singleton.spec.ts
  strategy/
    pricing.ts
    strategy-basic/
    strategy-medium/
    strategy-advanced/
    strategy.spec.ts
```

## Singleton

| سطح      | پیاده‌سازی                                           | نکته آموزشی                                                        |
| -------- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| basic    | سازنده private، فیلد static و متد getInstance        | کنترل ساخت نمونه توسط خود کلاس                                     |
| medium   | سرویس Injectable با scope پیش‌فرض Nest               | یک نمونه مشترک بین CounterReader و CounterWriter                   |
| advanced | DynamicModule، injection token، useExisting و کش TTL | تنظیمات immutable، اشتراک همان نمونه و پاک‌سازی در onModuleDestroy |

در basic، نمونه تا زمانی که همان ماژول JavaScript بارگذاری شده است باقی می‌ماند؛ حتی دو کانتینر Nest مستقل همان نمونه را می‌گیرند. در medium و advanced، هر کانتینر مستقل نمونه خودش را دارد. این نمونه‌ها در حافظه همان فرایند هستند و بین چند worker یا سرور به اشتراک گذاشته نمی‌شوند.

کش advanced مقدار رشته‌ای می‌پذیرد، زمان انقضای پیش‌فرض آن ۶۰ ثانیه است، با بازنویسی مقدار زمان انقضا تمدید می‌شود و کلید منقضی هنگام خواندن حذف می‌شود. کلید ناموجود یا منقضی پاسخ 404 دارد. هنگام بستن برنامه، محتوای کش پاک می‌شود.

```ts
import { SingletonAdvancedModule } from './singleton/singleton-advanced/singleton-advanced.module.js';

SingletonAdvancedModule.register({ ttlMs: 30_000 });
```

## Strategy

مثال مشترک هر سه سطح محاسبه قیمت است: مشتری `regular` تخفیف ندارد و مشتری `vip` بیست درصد تخفیف دارد. ورودی مبلغ عددی بین صفر و یک میلیارد با حداکثر دو رقم اعشار است؛ خروجی تا دو رقم اعشار گرد می‌شود.

در قرارداد `PricingStrategy`، ورودی و خروجی متد `discount` برحسب صدم واحد مبلغ است؛ مثلاً مبلغ ۱۰۰ به صورت ۱۰۰۰۰ به الگوریتم داده می‌شود. تبدیل و گردکردن نهایی در `calculateQuote` انجام می‌شود.

| سطح      | پیاده‌سازی                                                          | نکته آموزشی                                  |
| -------- | ------------------------------------------------------------------- | -------------------------------------------- |
| basic    | PricingStrategy، الگوریتم‌های concrete و PricingContext.setStrategy | تغییر الگوریتم بدون تغییر Context            |
| medium   | الگوریتم‌های Injectable و انتخاب از Map                             | جدا کردن ساخت استراتژی از مصرف آن            |
| advanced | توکن PRICING_STRATEGIES و ثبت کلاس‌ها با DynamicModule              | افزودن الگوریتم بدون تغییر منطق انتخاب سرویس |

در basic برای هر درخواست Context جدید ساخته می‌شود. medium و advanced الگوریتم را برای همان فراخوانی انتخاب می‌کنند؛ انتخاب یک درخواست روی درخواست‌های دیگر اثر نمی‌گذارد.

برای افزودن الگوریتم جدید در advanced، قرارداد `PricingStrategy` را پیاده‌سازی و کلاس را در فهرست ثبت وارد کنید:

```ts
import { Injectable } from '@nestjs/common';
import type { PricingStrategy } from './strategy/pricing.js';
import { StrategyAdvancedModule } from './strategy/strategy-advanced/strategy-advanced.module.js';
import {
  RegularAdvancedPricing,
  VipAdvancedPricing,
} from './strategy/strategy-advanced/strategy-advanced.service.js';

@Injectable()
class StaffPricing implements PricingStrategy {
  readonly name = 'staff';

  discount(amountInCents: number): number {
    return amountInCents * 0.5;
  }
}

StrategyAdvancedModule.register([
  RegularAdvancedPricing,
  VipAdvancedPricing,
  StaffPricing,
]);
```

این ثبت را جایگزین فراخوانی فعلی `StrategyAdvancedModule.register()` در `PatternsModule` کنید. فهرست ارسالی، کل رجیستری است. نام استراتژی‌ها باید یکتا و غیرخالی باشد؛ رجیستری خالی پذیرفته نمی‌شود. نوع مشتری ناشناخته پاسخ 400 می‌گیرد.

## مسیرهای HTTP

| متد  | مسیر                                   | ورودی                                 |
| ---- | -------------------------------------- | ------------------------------------- |
| GET  | /patterns/singleton/basic              | —                                     |
| POST | /patterns/singleton/basic/increment    | —                                     |
| GET  | /patterns/singleton/medium             | —                                     |
| POST | /patterns/singleton/medium/increment   | —                                     |
| PUT  | /patterns/singleton/advanced/:key      | `{"value":"hello"}`                   |
| GET  | /patterns/singleton/advanced/:key      | —                                     |
| POST | /patterns/strategy/basic/quote         | `{"amount":100,"customerType":"vip"}` |
| POST | /patterns/strategy/medium/quote        | همان ورودی                            |
| POST | /patterns/strategy/advanced/quote      | همان ورودی                            |
| GET  | /patterns/strategy/advanced/strategies | —                                     |

نمونه پاسخ قیمت برای مشتری vip:

```json
{
  "amount": 100,
  "customerType": "vip",
  "discount": 20,
  "total": 80
}
```

برای اجرای نمونه‌ها:

```sh
npm run start:dev
```

تست هویت نمونه‌ها، جداسازی کانتینرها، انقضا و پاک‌سازی کش، تعویض الگوریتم و افزودن استراتژی جدید:

```sh
npm test -- src/patterns
npm run test:e2e
npm run build
```

نمونه‌های قبلی در پوشه‌های `singelton` و `singeltonv2` و مسیرهای `/singleton/*` همچنان در پروژه موجودند؛ نمونه‌های سطح‌بندی‌شده مسیر مستقل `/patterns/*` دارند.
