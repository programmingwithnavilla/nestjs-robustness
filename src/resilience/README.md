# Resilience endpoints

هر کنترلر از پیاده‌سازی متناظر در `src/common/resilience` استفاده می‌کند و در `ResilienceModule` ثبت شده است. این endpointها برای آزمایش عملی پترن‌ها با عملیات شبیه‌سازی‌شده طراحی شده‌اند.

## اجرا

```powershell
npm run start:dev
```

آدرس پیش‌فرض `http://localhost:3000` است.

## پترن‌های پایه

| الگو               | درخواست                                                        | رفتار                                              |
| ------------------ | -------------------------------------------------------------- | -------------------------------------------------- |
| Validation         | `POST /resilience/validation` با `{"name":"Example","age":18}` | اعتبارسنجی ورودی و نمایش موارد نامعتبر با HTTP 400 |
| Exception Handling | `GET /resilience/exception-handling?fail=true`                 | تبدیل خطای وابستگی به HTTP 503                     |
| Timeout            | `GET /resilience/timeout?delayMs=100&timeoutMs=20`             | لغو عملیات و HTTP 504                              |
| Retry              | `GET /resilience/retry?failures=2&maxAttempts=3`               | موفقیت پس از سه تلاش و نمایش تأخیرها               |

## پترن‌های سطح متوسط

| الگو                         | درخواست                                                                          | رفتار                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Circuit Breaker              | `GET /resilience/circuit-breaker` و `POST /resilience/circuit-breaker?fail=true` | مشاهده وضعیت و باز شدن مدار پس از سه خطای متوالی                       |
| Exponential Backoff & Jitter | `GET /resilience/exponential-backoff?attempts=5&jitter=none`                     | محاسبه تأخیرها با سقف مشخص و پشتیبانی از `none`، `full` و `equal`      |
| Fallback                     | `GET /resilience/fallback?fail=true`                                             | بازگرداندن داده پشتیبان                                                |
| Rate Limiting                | `GET /resilience/rate-limiting?cost=3`                                           | مصرف ظرفیت و HTTP 429 برای درخواست بعدی تا زمان بازیابی ظرفیت          |
| Health Check                 | `GET /resilience/health-check?scope=readiness&dependencyHealthy=false`           | گزارش وضعیت وابستگی و HTTP 503                                         |
| Graceful Shutdown            | `GET /resilience/graceful-shutdown?forceTimeout=true`                            | مشاهده پایان مهلت تخلیه، لغو کار فعال و اجرای cleanup در یک نمونه محلی |

برای بازیابی Circuit Breaker پس از باز شدن مدار، دو ثانیه صبر کنید و `POST /resilience/circuit-breaker` را بدون پارامتر `fail` اجرا کنید.

## پترن‌های پیشرفته

| الگو                 | درخواست                                                                           | رفتار                                                     |
| -------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Bulkhead             | `GET /resilience/bulkhead?queueTimeout=true`                                      | مشاهده محدودیت هم‌زمانی، رد درخواست اضافه و پایان مهلت صف |
| Idempotency          | `POST /resilience/idempotency` با هدر `Idempotency-Key` و بدنه `{"value":"demo"}` | اجرای یک بار و بازپخش نتیجه برای کلید و ورودی یکسان       |
| Backpressure         | `GET /resilience/backpressure`                                                    | مشاهده انتظار تولیدکننده برای آزاد شدن ظرفیت و مصرف FIFO  |
| Load Shedding        | `GET /resilience/load-shedding?shedNormal=true`                                   | رد کار عادی و پذیرش کار بحرانی                            |
| Dead Letter Queue    | `POST /resilience/dead-letter-queue` با `{"message":"demo"}`                      | ثبت پیام ناموفق                                           |
| Graceful Degradation | `GET /resilience/graceful-degradation?mode=reduced`                               | ارائه داده با سطح کاهش‌یافته                              |
| Chaos Testing        | `GET /resilience/chaos-testing?fault=failure`                                     | تزریق خطای کنترل‌شده به عملیات آزمایشی                    |

مسیرهای تکمیلی DLQ شامل `GET /resilience/dead-letter-queue` برای فهرست پیام‌ها، `GET /resilience/dead-letter-queue/:id` برای مشاهده و `POST /resilience/dead-letter-queue/:id/redrive` برای تلاش مجدد هستند. پارامتر `fail=true` شکست عملیات redrive را شبیه‌سازی می‌کند.

نمونه‌های Circuit Breaker، Rate Limiting، Idempotency و DLQ وضعیت خود را بین درخواست‌ها در حافظه پردازش نگه می‌دارند. نمونه Graceful Shutdown چرخه عمر یک عملیات آزمایشی را کنترل می‌کند. مسیرهای قبلی `/test-circuit` همچنان قابل استفاده هستند.

## نمونه درخواست Idempotency

```powershell
Invoke-RestMethod -Method Post `
  -Uri 'http://localhost:3000/resilience/idempotency' `
  -Headers @{ 'Idempotency-Key' = 'demo-1' } `
  -ContentType 'application/json' `
  -Body '{"value":"demo"}'
```

درخواست را با همان کلید و بدنه تکرار کنید تا `operationId` یکسان دریافت کنید. تغییر مقدار `value` برای همان کلید HTTP 409 ایجاد می‌کند.

## تست HTTP

```powershell
npm run test:e2e -- test/resilience.e2e-spec.ts
```
