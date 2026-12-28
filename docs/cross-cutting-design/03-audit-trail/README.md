<div dir="rtl">

# Audit Trail / Security Audit Logs

## ۱. صورت مسئله و مرز سیستم

یک سازمان چند سرویس محصولی و مالی دارد. تغییر نقش کاربر، تأیید پرداخت، تغییر تنظیمات، تلاش ناموفق برای دسترسی به منابع حساس و مشاهده اطلاعات محرمانه باید قابل پیگیری و بررسی باشند. تیم امنیت می‌خواهد با شناسه کاربر، شناسه منبع، عملیات، زمان و Correlation ID سابقه رویداد را جست‌وجو کند و بتواند کامل‌بودن و دست‌نخورده‌بودن توالی ثبت‌شده را ارزیابی کند.

سامانه Audit Trail با Debug Log و تله‌متری عمومی تفاوت دارد. رویداد Audit یک رکورد ساختاریافته درباره عمل امنیتی یا تجاری، عامل آن، نتیجه و منبع تأییدشده است و چرخه دسترسی، دوام و نگهداری مستقل دارد. پیام‌های خطای فنی، Stack Trace، Metric و Trace برای عیب‌یابی در سامانه Observability نگهداری می‌شوند.

**فرض مسئله:** این سرویس در سازمان چندمستاجری (Multi-Tenant) به‌صورت مرکزی مستقر است. دوره‌های نگهداری، اعداد بار و اهداف سرویس صرفاً فرض طراحی برای امتحان‌اند و الزام مقرراتی محسوب نمی‌شوند.

## ۲. کاربران و سیستم‌های بیرونی

| عنصر | مسئولیت |
| --- | --- |
| Product Services | ثبت و انتشار رویداد معتبر Audit همراه شناسه یکتا و داده حداقلی |
| Security Auditor | جست‌وجو، مشاهده و درخواست بررسی تمامیت رویدادهای مجاز |
| Retention Admin | مدیریت سیاست دوره نگهداری و مجوز فرایند پاکسازی، بدون دسترسی ضمنی به محتوای Audit |
| Organization IdP | احراز هویت کاربران سازمانی و ارائه توکن هویت به پورتال |

## ۳. Functional Requirements

- دریافت رویدادهای Audit به‌شکل تکی یا Batch از سرویس‌های مجاز؛ پذیرش فقط پس از اعتبارسنجی Schema و محدودیت اندازه.
- ثبت تغییرات موفق کسب‌وکار، مانند تغییر Permission، همراه نتیجه در همان تراکنش داده منبع با الگوی Transactional Outbox و ارسال قابل تلاش مجدد به سرویس Audit.
- ثبت تلاش ناموفق یا دسترسی ردشده به منابع حساس به‌عنوان نتیجه `DENIED` یا `FAILED`، از مسیر پایدار مستقل از تراکنشی که Rollback شده است.
- ثبت Append-Only رویداد شامل منبع، Tenant، Actor، Action، Resource، Outcome، زمان وقوع و Correlation ID؛ حذف داده غیرضروری یا حساس پیش از ذخیره.
- حذف تکرار رویداد بر اساس شناسه پایدار منبع و تشخیص تلاش برای استفاده دوباره از همان شناسه با محتوای متفاوت.
- جست‌وجو و صفحه‌بندی رویداد بر اساس زمان، عامل، عملیات، نتیجه و منبع؛ نمایش وضعیت به‌روز بودن ایندکس جست‌وجو.
- کنترل دسترسی به مشاهده و صادرات داده، ثبت خودِ عملیات حساس Audit، بررسی تمامیت Hash Chain و اجرای سیاست نگهداری کنترل‌شده.

## ۴. Non-Functional Requirements / SLO

| ویژگی | هدف فرضی |
| --- | --- |
| Availability | 99.95% برای پذیرش درخواست معتبر |
| Latency | p95 پذیرش پایدار Batch معمولی ۲۰ رویدادی کمتر از 200ms؛ p95 جست‌وجوی آنلاین ۳۰ روز اخیر کمتر از 300ms برای صفحه محدود |
| Throughput | میانگین 2,000 و پیک 8,000 رویداد Audit در ثانیه |
| Durability | تأیید پذیرش پس از commit پایدار در مخزن authoritative، با تکثیر و quorum مناسب؛ جلوگیری از گم‌شدن تأیید محلی |
| Consistency | ترتیب قطعی و بدون شکاف برای جریان ثبت‌شده در هر Stream؛ ترتیب سراسری همه رویدادها الزامی نیست |
| Search Freshness | هدف p99 تأخیر ایندکس کمتر از 30 ثانیه در بار طراحی‌شده؛ جست‌وجو eventual consistent است |
| Security | mTLS برای منبع، کنترل Tenant، حداقل دسترسی، رمزنگاری، Redaction و ثبت دسترسی حساس |
| Integrity | Hash Chain نسخه‌دار و Checkpoint امضاشده در مخزن مستقل تغییرناپذیر |

Availability و Latency در آزمون بار و با اندازه‌گیری درخواست معتبر بررسی می‌شوند. پاسخ `ACCEPTED` به معنی commit در مخزن Audit است، حتی اگر ایندکس جست‌وجو هنوز آن رویداد را نمایش ندهد.

## ۵. Traffic & Capacity — Read/Write Ratio

| نوع عملیات | میانگین | پیک فرضی |
| --- | ---: | ---: |
| Read — درخواست جست‌وجو | 200 RPS | 800 RPS |
| Write — ثبت منطقی رویداد | 2,000 event/s | 8,000 event/s |
| Write — درخواست HTTP با Batch متوسط ۲۰ رویدادی | 100 RPS | 400 RPS |

- نسبت Read:Write در سطح عملیات منطقی برابر `1:10` و در سطح درخواست HTTP با Batch متوسط برابر `2:1` است. این دو لایه ظرفیت باید جداگانه اندازه‌گیری شوند.
- با حجم متوسط `1,600 B` برای هر رویداد منطقی شامل متادیتا و هش، رشد روزانه `2,000 × 86,400 × 1,600 = 276.48 GB` است. نگهداری ۳۰ روز حدود `8.2944 TB` و ۹۰ روز حدود `24.8832 TB` داده منطقی نیاز دارد. با سه کپی، داده رویداد به‌تنهایی حدود `74.65 TB` ظرفیت می‌خواهد؛ ایندکس، Outbox، Checkpoint، بکاپ و فشرده‌سازی جداگانه محاسبه می‌شوند.
- فرض دوره نگهداری: مخزن authoritative تا ۹۰ روز و ایندکس جست‌وجوی سریع تا ۳۰ روز. برای بازه قدیمی‌تر، Query مجاز و محدود روی مخزن اصلی اجرا می‌شود. در صورت نیاز به آرشیو بلندتر، immutable object archive و سیاست بازیابی جدا طراحی می‌شوند.
- پهنای باند payload پیک با فرض درخواست جست‌وجوی `500 B` و پاسخ `8,000 B` و نتیجه پذیرش متوسط `80 B` به‌ازای هر رویداد: ورودی `8,000 × 1,600 + 800 × 500 = 13.2 MB/s`، خروجی `800 × 8,000 + 8,000 × 80 = 7.04 MB/s`؛ مجموع تقریبی `20.24 MB/s` یا `161.92 Mbps`. سربار TLS/HTTP، انتقال به Replica و Search Index در این عدد لحاظ نشده‌اند.
- بار ممکن است به‌دلیل یک Producer بسیار پرتراکنش یا بازیابی backlog ناگهان افزایش یابد. انتخاب Stream پایدار بر اساس Tenant و شارد، محدودیت نرخ و Batch، و آزمون ظرفیت هر پارتیشن برای کنترل Hot Key ضروری است.

## ۶. API Design

| API نمونه | کاربرد |
| --- | --- |
| `POST /v1/audit-events:batch` | ارسال Batch رویدادهای یکتا؛ پاسخ برای هر مورد `ACCEPTED`، `DUPLICATE`، `REJECTED` یا `CONFLICT` |
| `GET /v1/audit-events?from=...&to=...&actor=...&cursor=...` | فیلتر و جست‌وجوی مجاز با Cursor و اعلام watermark جست‌وجو |
| `GET /v1/audit-streams/{id}/verify?fromSeq=...&toSeq=...` | بررسی تمامیت محدوده محدود با Checkpoint معتبر؛ درخواست بزرگ به‌عنوان Job جدا قابل اجرا است |
| `PUT /v1/retention-policy` | تغییر نسخه سیاست نگهداری با احراز مجوز، ثبت سابقه و تأیید متناسب با حساسیت عملیات |

نمونه فیلدهای مجاز یک رویداد:

```json
{
  "sourceEventId": "f3b2b1ad-b004-4a43-9957-8fa456a36111",
  "schemaVersion": 1,
  "actorRef": "user-123",
  "action": "ROLE_PERMISSION_CHANGED",
  "resourceRef": "role-456",
  "outcome": "SUCCESS",
  "occurredAt": "2026-12-27T09:10:00Z",
  "correlationId": "request-789",
  "details": { "permissionKey": "approve_payment" }
}
```

Tenant و Source باید از هویت معتبر Producer استخراج یا با آن تطبیق داده شوند. ساعت `occurredAt` ادعای منبع است و سرویس زمان `acceptedAt` را مستقل ثبت می‌کند. ترتیب authoritative براساس شماره Stream است، حتی اگر ساعت دستگاه منبع نادرست باشد.

در Batch، هر `ACCEPTED` بعد از commit مربوط به همان رویداد بازگردانده می‌شود. اگر اتصال پیش از دریافت پاسخ قطع شد، Producer می‌تواند کل Batch را با همان شناسه‌ها دوباره ارسال کند. اندازه صفحه Search محدود، مرتب‌سازی بر مبنای `acceptedAt` به همراه کلید یکتا و Tenant Filter اجباری است. شناسه Tenant در Query کاربر به‌تنهایی مجوز دسترسی ایجاد نمی‌کند.

## ۷. Data Model و قیود مهم

| Entity | مسئولیت و کلید |
| --- | --- |
| `TENANT` | مرز سازمان و جداسازی داده؛ `id` کلید اصلی |
| `AUDIT_SOURCE` | منبع معتبر و شناسه هویت آن؛ تعلق به Tenant مشخص |
| `AUDIT_STREAM` | شارد ثابت منطقی رویدادهای Tenant و Head جاری؛ کلید یکتا روی `(tenant_id, shard_no)` |
| `AUDIT_EVENT` | رکورد authoritative تغییرناپذیر؛ کلید مرکب `(stream_id, sequence)`؛ شامل `source_id`، `source_event_id`، `accepted_at`، Canonical Payload، `prev_hash` و `event_hash` |
| `EVENT_RECEIPT` | کلید یکتای مرکب `(tenant_id, source_id, source_event_id)` و fingerprint محتوای مجاز؛ اشاره به `(stream_id, sequence)` |
| `INDEX_OUTBOX` | پیام انتقال ایمن به Search Index؛ شناسه و ارجاع یکتا به `(stream_id, sequence)`، وضعیت تلاش و lease |
| `STREAM_CHECKPOINT` | Head امضاشده شامل Stream، Sequence، Hash و کلید شیء تغییرناپذیر؛ مستقل از حذف رویداد پس از انقضا |
| `RETENTION_POLICY` | نسخه سیاست Tenant، تعداد روزهای نگهداری و وضعیت توقف حذف به‌دلیل Hold؛ کلید مرکب `(tenant_id, version)` |

رویدادها بر اساس Stream و زمان پذیرش توزیع می‌شوند. نگاشت شارد یک Tenant باید پایدار باشد. جدول Receipt امکان یکتایی dedup را مستقل از پارتیشن زمانی Event فراهم می‌کند؛ نگهداری Receipt باید با دوره نگهداری داده و بیشترین افق مجاز Retry/Replay هماهنگ شود تا رخداد قدیمی به‌اشتباه دوباره ثبت نشود.

مخزن جست‌وجو Projection مشتق‌شده از Ledger است و می‌توان آن را بازسازی کرد. Actor، Action، Resource، Outcome، زمان و Correlation ID از Canonical Payload برای ایندکس استخراج می‌شوند. ایندکس منبع معتبر برای اثبات وجود یا عدم وجود قطعی رویداد نیست.

## ۸. C1 — System Context

![C1 System Context](images/01-context.png)

تمرکز سطح اول بر مرز قابلیت Audit است. Product Services رویدادهای تجاری/امنیتی را ارسال می‌کنند. Auditor جست‌وجو و صحت زنجیره را بررسی می‌کند. Retention Admin سیاست نگهداری را مدیریت می‌کند و فرایند حذف را طبق مجوز مشخص کنترل می‌کند. IdP موجود سازمان، هویت انسانی را تأمین می‌کند و تصمیم مجوز مشاهده همچنان در سامانه Audit اجرا می‌شود.

Producer مالک داده عملیاتی دامنه خود است و Audit Trail مالک تاریخچه Audit پذیرفته‌شده است. سرویس Audit تراکنش دامنه‌ای مانند پرداخت را اجرا نمی‌کند.

## ۹. C2 — Container Diagram

![C2 Container Diagram](images/02-container.png)

| Container | فناوری فرضی | مسئولیت |
| --- | --- | --- |
| Audit Ingestion API | Spring Boot | اعتبار هویت منبع، Schema، Redaction، dedup و ثبت پایدار |
| Audit Portal | React SPA | جست‌وجو، نمایش نتیجه Verify و مدیریت سیاست مجاز |
| Audit Management API | Spring Boot | کنترل نقش و Tenant، Search/Verify و مدیریت نسخه سیاست |
| Authoritative Audit Ledger | Distributed SQL | رویدادهای Append-Only، Receipt، Stream Head، Outbox و سیاست |
| Projection Worker | Java Worker | پردازش Outbox و ایجاد سند ایندکس به‌شکل idempotent |
| Search Index | OpenSearch | جست‌وجوی سریع ۳۰ روز اخیر و فیلترها |
| Maintenance Worker | Java Worker | ایجاد Checkpoint، بررسی دوره‌ای تمامیت و اجرای Retention ثبت‌شده |
| Immutable Checkpoint Vault | Object Storage (WORM) | ذخیره نسخه‌های امضاشده Checkpoint و Manifest حفظ/حذف |

مسیر نوشتن: Producer از outbox خودش رویداد را با HTTPS/mTLS ارسال می‌کند. Ingestion API پس از آماده‌سازی داده، `AUDIT_EVENT`، `EVENT_RECEIPT`، تغییر `AUDIT_STREAM` و `INDEX_OUTBOX` را در یک تراکنش ثبت می‌کند. Projection Worker پیام Outbox را می‌خواند، با شناسه `(stream_id, sequence)` به‌صورت idempotent در OpenSearch درج و بعد از موفقیت وضعیت انتقال را به‌روزرسانی می‌کند.

مسیر خواندن: Audit Portal پس از OIDC به Management API درخواست می‌دهد؛ API مجوز Tenant/Scope را بررسی و در بازه داغ روی Search Index جست‌وجو می‌کند. بررسی تمامیت بر Ledger و Checkpoint Vault تکیه دارد. دسترسی حساس به گزارش یا Verify پیش از بازگرداندن داده در یک Stream امنیتی داخلی ثبت می‌شود. عملیات تغییر Retention با سیاست نسخه‌دار و رویداد Audit همان تراکنش ثبت می‌شود.

قرار دادن OpenSearch در مسیر commit رویداد ضروری نیست؛ این تفکیک امکان پذیرش رویداد را در زمان خرابی سرویس جست‌وجو، تا ظرفیت قابل تحمل backlog، حفظ می‌کند.

## ۱۰. C3 — Component Diagram (Audit Ingestion API)

![C3 Component Diagram](images/03-component.png)

| Component | مسئولیت |
| --- | --- |
| Batch Controller | دریافت درخواست محدودشده و تولید پاسخ به‌ازای هر رویداد |
| Producer Identity Resolver | استخراج Tenant/Source از هویت سرویس معتبر |
| Ingestion Coordinator | هدایت اعتبارسنجی، Redaction، Canonicalization و ثبت |
| Audit Redaction Policy | allowlist متادیتا و جلوگیری از ذخیره داده حساس غیرضروری |
| Event Canonicalizer | تولید representation قطعی نسخه‌دار و digest برای dedup |
| Ledger Appender | فراخوانی ثبت اتمیک و افزایش ترتیب Stream و محاسبه Hash Chain |
| Ledger Repository | اجرای تراکنش با قید یکتا، قفل Head و Outbox |

برای یک ورودی معتبر، Appender ابتدا در تراکنش کلید Receipt را claim می‌کند. در صورت وجود Receipt قبلی، fingerprint را مقایسه می‌کند؛ داده یکسان همان نتیجه را دریافت می‌کند و داده متفاوت `CONFLICT` می‌گیرد. سپس Head جریان قفل، Sequence بعدی تخصیص، هش تولید و رویداد پایدار ثبت می‌شود. Receipt، Head و Outbox در همان تراکنش کامل می‌شوند. Claim موقت برای رسید ناقص خارج از تراکنش باقی نمی‌ماند.

در صورت رقابت، قید یکتا روی Receipt و قفل Head یا serialization conflict باعث تکرار کنترل‌شده تراکنش محلی می‌شود. در شکست commit پاسخ موفقیت صادر نمی‌شود.

## ۱۱. C4 — Code / Class Diagram (Ledger Appender)

![C4 Code Class Diagram](images/04-code-class.png)

- `LedgerAppender` رفتار اصلی `append` را هماهنگ می‌کند و تراکنش واحد را از طریق `LedgerUnitOfWork` اجرا می‌کند.
- `LedgerTransaction` یک رابط در مرز ثبت اتمیک است و عملیات claim رسید، قفل Head، درج Event، Receipt، Outbox و پیشرفت Head را در همان تراکنش فراهم می‌کند. پیاده‌سازی آن در Component مربوط به Ledger Repository انجام می‌شود.
- `HashChain` محاسبه fingerprint رویداد نرمال‌شده و هش زنجیره را با الگوریتم و Canonicalization نسخه‌دار انجام می‌دهد.
- `CanonicalEvent` ساختار ورودی معتبر شده بدون راز و اطلاعات غیرضروری است. `AppendReceipt` شناسه منطقی و شماره ترتیب نهایی را بازمی‌گرداند.

فرمول مفهومی هش، با serialization بدون ابهام و طول یا نوع مشخص برای هر میدان، چنین است:

```text
eventHash = SHA256(domain || streamId || sequence || prevHash || canonicalEvent)
```

`canonicalEvent` شامل متادیتای مؤثر مانند `acceptedAt` ذخیره‌شده است. fingerprint مخصوص dedup از داده مجاز ورودی و نسخه قرارداد محاسبه می‌شود و زمان پذیرش جدید در آن وارد نمی‌شود؛ بنابراین Retry عیناً همان عملیات را تکرار می‌کند.

## ۱۲. ERD — Entity Relationship Diagram

![Audit Trail Database ERD](images/05-database-erd.png)

- هر Tenant می‌تواند چند Source، چند Stream و چند نسخه Retention Policy داشته باشد.
- هر Stream چند Event مرتب‌شده و چند Checkpoint دارد. کلید Event ترکیب Stream و Sequence است.
- هر Source چند Event تولید می‌کند. کلید Receipt از Tenant، Source و شناسه ثابت رویداد منبع ساخته می‌شود.
- برای هر Event پذیرفته‌شده یک Receipt وجود دارد و در دوره پردازش یک رکورد Index Outbox ایجاد می‌شود؛ Outbox تحویل‌شده پس از دوره تعیین‌شده پاک می‌شود.
- Checkpoint به Sequence و Hash اشاره دارد و FK اجباری به Event قدیمی ندارد؛ زیرا رویداد پس از انقضای قانونیِ سیاست سازمانی ممکن است حذف شود.

**تمامیت و Retention:** Maintenance Worker به‌صورت دوره‌ای Head یک Stream را از snapshot سازگار می‌خواند، `{streamId, sequence, headHash, timestamp, signingKeyId}` را با کلید جداگانه امضا و Checkpoint را در WORM Vault ثبت می‌کند. ترتیب و `prev_hash` و هش هر Event در Verify دوباره محاسبه و با Checkpoint معتبر مقایسه می‌شود. پیش از پاکسازی دوره منقضی، Manifest امضاشده‌ای شامل مرز زنجیره موجود و مرز نگهداری ثبت می‌شود تا بررسی بخش باقی‌مانده از یک Anchor معتبر شروع شود. اجرای Hold، سیاست نسخه‌دار، و audit خود عملیات Retention لازم است.

Ledger در دوره نگهداری با نقش عملیاتی Append-Only محافظت می‌شود. حذف مجاز پس از پایان دوره فقط توسط Maintenance Worker با نقش جدا و سیاست تأییدشده صورت می‌گیرد. Head و Outbox داده عملیاتی mutable هستند. Hash Chain به‌تنهایی در برابر فرد دارای دسترسی هم‌زمان به تمام سیستم‌ها و کلیدها کافی نیست؛ Checkpoint امضاشده مستقل قدرت کشف دستکاری گذشته را افزایش می‌دهد و فاصله بین Checkpointها پنجره تشخیص متفاوتی دارد.

## ۱۳. Reliability, Security & Observability

| چالش | راهکار پیشنهادی |
| --- | --- |
| گم‌شدن Audit بعد از تغییر کسب‌وکار | Transactional Outbox داخل همان DB و تراکنش منبع. درج ناقص Source Audit موجب rollback همان تغییر حساس می‌شود؛ Relay پس از commit ارسال می‌کند. |
| تلاش ناموفق یا درخواست ردشده | رویداد شکست در تراکنش/کانال پایدار مستقل ثبت می‌شود؛ Outbox تراکنش Rollback‌شده آن را حفظ نمی‌کند. |
| Timeout, Retry, Duplicates | کلید پایدار Receipt و fingerprint، retry با backoff، idempotent projection، پاسخ جزئی Batch و حفظ نتیجه اصلی. |
| خرابی Search Index | نگهداری Outbox و اعمال محدودیت backlog؛ Query قدیمی یا ناقص را با watermark مشخص نمایش می‌دهیم. بازسازی Index از Ledger. |
| Spikes و Hot Stream | شارد منطقی یکنواخت در هر Tenant، نرخ/سهمیه Producer، Batch محدود، queue backlog و ظرفیت تست‌شده. |
| خرابی DB یا منطقه | commit با quorum محلی؛ retry و spool/outbox پایدار در منبع. برای منطقه دوم، RPO هدف ≤5 دقیقه و RTO هدف ≤30 دقیقه به شرط async replica و replay منبع، قابل اثبات با drill است. |
| Privacy | allowlist فیلدها، شناسه مرجع به‌جای داده کامل، عدم ذخیره password، token، secret یا محتوای حساس غیرضروری؛ اندازه و نوع داده نیز اعتبارسنجی می‌شوند. |
| Tenant Isolation | Tenant از هویت معتبر، جداسازی نقش Producer، Auditor و Retention Admin، فیلتر Tenant در Ledger و Search، جلوگیری از export بدون Scope، mTLS/OIDC. |
| Observability | نرخ acceptance/duplicate/conflict/drop و خطای Schema، p95 commit/query، طول backlog، سن قدیمی‌ترین Outbox، index freshness، mismatch هش، سن Checkpoint و رویداد Retention. |

برای ترافیک فنی این سامانه، Metric و Trace جدا از محتوای Audit ثبت می‌شوند. درخواست Debug به سامانه Audit نباید باعث ثبت Audit بازگشتی نامحدود شود؛ تنها عملیات حساس تعریف‌شده در سیاست Audit داخلی ثبت می‌شوند.

سرویس مرکزی می‌تواند رویدادهای پذیرفته‌شده را محافظت کند، اما کامل‌بودن وقوع در منبع را به‌تنهایی تضمین نمی‌کند. باید Producerها با پوشش Outbox، کنترل دامنه و reconciliation تعداد/شناسه رویدادهای موردانتظار پایش شوند. هویت منبع معتبر لزوماً به معنی صحت مستقل ادعای Actor داخل payload نیست.

## ۱۴. سؤالات تکمیلی Technical Team Lead و دفاع از طراحی

**سؤال:** سرویس محصول پس از commit تغییر Permission از کار می‌افتد و قبل از ارسال Audit پاسخ می‌دهد. آیا رویداد از بین رفته است؟

**پاسخ پیشنهادی:** اگر رویداد و تغییر Domain در یک تراکنش همراه Transactional Outbox ذخیره شده‌اند، Relay پس از بازیابی دوباره آن را با `sourceEventId` پایدار ارسال می‌کند. Audit API بعد از ثبت پایدار Receipt پاسخ می‌دهد. اگر سرویس فقط Log را پس از commit و در حافظه ساخته باشد، بین commit و ارسال یک پنجره از دست رفتن رویداد وجود دارد.

**سؤال:** هش هر Event کافی است تا Audit Trail دست‌نخورده باشد؟

**پاسخ پیشنهادی:** مهاجم دارای دسترسی نوشتن می‌تواند هش‌های ذخیره‌شده بعدی را نیز بازسازی یا انتهای زنجیره را حذف کند. Checkpoint امضاشده و مستقل در WORM Vault، کنترل دسترسی به کلید امضا، append-only DB و بررسی دوره‌ای، دفاع چندلایه ایجاد می‌کنند. در صورت الزام به اثبات سریع‌تر، فاصله Checkpoint کم‌تر و هزینه ثبت/امضا بیشتر می‌شود.

**سؤال:** اگر بررسی امنیتی باید آخرین رویداد را بلافاصله ببیند، آیا Search Index کافی است؟

**پاسخ پیشنهادی:** خیر؛ Projection دارای lag است. برای تصمیم حساس از خواندن محدود و مجاز Ledger یا انتظار برای watermark مشخص استفاده می‌کنیم. برای گزارش حجیم، Search Index سریع‌تر است و freshness به‌صورت صریح اعلام می‌شود.

**اعتبارسنجی قبل از بهره‌برداری:** تست replay یک Event با همان Payload و با Payload متفاوت، خرابی Producer در مرز commit، crash Ingestion بعد از commit و قبل از ACK، failover مخزن داده، خرابی موقت Search، tenant access منفی، Redaction داده محرمانه، دستکاری آزمایشی یک رکورد و حذف انتهای زنجیره در مقابل Checkpoint مستقل، تمرین Retention/Hold و تست بار ۸ هزار Event/s با توزیع نامتوازن شاردها.

> تصمیم نهایی Team Lead: مسئولیت Audit در سمت Source و سرویس مرکزی باید صریح باشد. تنها پس از آزمون ظرفیت، بررسی اهداف SLO و تمرین بازیابی، می‌توان درباره تعداد پارتیشن، روش تکثیر، فاصله Checkpoint و هزینه نگهداری تصمیم گرفت.

[بازگشت به فهرست قابلیت‌های مشترک](../README.md)

</div>
