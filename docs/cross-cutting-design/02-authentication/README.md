<div dir="rtl">

# Authentication & Session Management

**سطح سختی:** پیشرفته / Technical Team Lead · **محور معماری:** احراز هویت، مدیریت نشست و چرخه توکن

## صورت مسئله

یک سازمان چندین محصول وب و موبایل دارد. کاربران باید از طریق یک سامانه مرکزی وارد شوند، نشست‌های دستگاه‌های مختلف خود را مدیریت کنند و بدون ورود مجدد در بازه مجاز، Access Token جدید بگیرند. کاربر باید بتواند از یک دستگاه یا تمام دستگاه‌های خود خارج شود. سامانه از MFA اختیاری و بازیابی رمز عبور نیز پشتیبانی می‌کند.

محصولات سازمانی اعتبار Access Token را بررسی می‌کنند. برای عملیات حساس، وضعیت فعلی نشست نیز باید بررسی شود. سامانه نباید رمز عبور یا Refresh Token خام را در دیتابیس نگه دارد.

**Authentication** تعیین می‌کند درخواست از طرف چه هویتی صادر شده است. **Authorization / RBAC** تعیین می‌کند آن هویت مجاز به اجرای کدام عملیات روی کدام منبع است. سامانه حاضر مسئول احراز هویت و اعتبار نشست است. تصمیم Role و Permission در ماژول RBAC یا سرویس مجوز اجرا می‌شود.

## نیازمندی‌های عملکردی (Functional Requirements)

- ورود با شناسه حساب و رمز عبور، با کنترل حساب فعال و محدودیت تلاش ناموفق.
- انجام مرحله دوم ورود برای حساب‌هایی که MFA فعال دارند.
- صدور Access Token کوتاه‌عمر و Refresh Token تصادفی برای یک نشست مشخص.
- چرخش Refresh Token در هر Refresh، تشخیص استفاده دوباره و لغو خانواده نشست در صورت reuse.
- مشاهده نشست‌های فعال، خروج از نشست فعلی یا لغو همه نشست‌های حساب.
- بازیابی رمز عبور با لینک کوتاه‌عمر و یک‌بارمصرف؛ پس از تغییر رمز، نشست‌های قبلی لغو شوند.
- انتشار public keys برای اعتبارسنجی محلی Access Token و ارائه مسیر بررسی آنلاین نشست برای عملیات حساس.
- ثبت رویدادهای امنیتی مانند ورود موفق، تلاش ناموفق، تغییر رمز، خروج و reuse، بدون ثبت secret یا token خام.

## نیازمندی‌های غیرعملکردی (Non-Functional Requirements)

| ویژگی | هدف فرضی آزمون |
| --- | --- |
| Availability | 99.95٪ ماهانه برای Authentication API |
| Login Latency | p95 کمتر از 400ms در بار تعریف‌شده، بدون زمان پاسخ انسانی MFA |
| Refresh Latency | p95 کمتر از 200ms |
| Session Introspection | p95 کمتر از 80ms در همان منطقه |
| Consistency | مصرف Refresh Token، صدور جایگزین و logout در مرجع نشست با سازگاری قوی |
| Scalability | API بدون وضعیت محلی و قابلیت افزایش نمونه‌ها، KDF و DB با ظرفیت اندازه‌گیری‌شده |
| Security | Password hashing، TLS، جلوگیری از credential stuffing، حفاظت از کلیدهای امضا و MFA |
| Auditability | ثبت رویداد امنیتی با شناسه عملیات، زمان، نتیجه و شناسه نشست در صورت وجود |

### فرض‌های سناریو

- محصولات first-party هستند و در مثال نیازی به federation چندسازمانی نداریم. ثبت‌نام و مدیریت گردش کار Role/Permission خارج از محدوده است.
- Access Token یک JWT همراه امضای نامتقارن، claimهای `sub`، `sid`، `iss`، `aud`، `exp` و `kid` در header دارد و حداکثر ۵ دقیقه اعتبار دارد.
- Refresh Token رشته تصادفی با entropy کافی است و به Client و نشست متصل می‌شود. در مثال عمر مطلق نشست ۳۰ روز و حداکثر عدم فعالیت ۷ روز است.
- JWT مجاز عادی تا پایان TTL به‌صورت محلی پذیرفته می‌شود. برای عملیات حساس، سرویس مقصد علاوه بر بررسی JWT، وضعیت authoritative نشست را به‌صورت آنلاین کنترل می‌کند. در دسترس نبودن مرجع نشست در مسیر حساس به رد یا خطای قابل تکرار منجر می‌شود.
- MFA در این مثال TOTP است. حساب عادی نیازمند MFA نیست، ولی محصول می‌تواند برای عملیات حساس احراز هویت مجدد بخواهد.

## Traffic & Capacity — نسبت Read/Write

**Read** یعنی درخواست بررسی نشست، دریافت کلید عمومی یا نمایش نشست‌ها از Authentication API. **Write** یعنی ورود، Refresh، logout، تغییر رمز یا عملیات مربوط به MFA و recovery. اعتبارسنجی محلی JWT در محصولات جزو RPS این سرویس نیست.

| نوع درخواست | Average RPS | Peak RPS (چهار برابر) |
| --- | ---: | ---: |
| Read | 2,800 | 11,200 |
| Write | 400 | 1,600 |
| مجموع | 3,200 | 12,800 |

**Read/Write Ratio:** `7:1` در میانگین و پیک فرضی.

### تخمین ذخیره‌سازی

فرض کنیم ۴۰ login/s، ۳۲۰ refresh/s و ۴۰ write/s برای سایر عملیات داریم. برای تخمین محافظه‌کارانه، اندازه‌های زیر مجموع داده منطقی جدید شامل متادیتا، digest و رویدادهای مرتبط هستند؛ تغییر وضعیت ردیف قبلی هزینه I/O جداگانه دارد.

</div>

| Operation | Average ops/s | Logical new bytes / op | Daily volume |
| --- | ---: | ---: | ---: |
| Login / session creation | 40 | 1,000 B | 3.456 GB |
| Refresh rotation | 320 | 300 B | 8.2944 GB |
| Other writes | 40 | 500 B | 1.728 GB |
| **Total** | **400** | — | **13.4784 GB/day** |

<div dir="rtl">

فرمول نمونه: `320 × 86,400 × 300 = 8,294,400,000 B/day`. اگر تمام داده‌های جدید ۳۰ روز آنلاین بمانند، حدود **404.35 GB منطقی** برآورد می‌شود. TTL نشست و challenge، حذف مجاز و archive رویدادهای امنیتی حجم آنلاین را تغییر می‌دهند. replica، WAL، ایندکس و overhead دیتابیس جدا اندازه‌گیری می‌شوند.

Digest توکن مصرف‌شده را تا پایان عمر مطلق خانواده نگه می‌داریم تا reuse قابل تشخیص باشد. Challenge بازیابی مثال ۱۰ دقیقه اعتبار دارد. داده رویدادهای امنیتی ۳۰ روز آنلاین و طبق سیاست سازمان به آرشیو جدا منتقل می‌شوند.

### تخمین پهنای باند در پیک

</div>

| Operation | Peak RPS | Mean input | Mean output |
| --- | ---: | ---: | ---: |
| Read | 11,200 | 350 B | 500 B |
| Write | 1,600 | 700 B | 900 B |

- Input: `11,200 × 350 + 1,600 × 700 = 5.04 MB/s`.
- Output: `11,200 × 500 + 1,600 × 900 = 7.04 MB/s`.
- Total application payload: **12.08 MB/s** in decimal units.

<div dir="rtl">

سربار HTTP/TLS، ترافیک داخلی، انتقال replica و ایمیل جدا محاسبه می‌شوند. برای ظرفیت ورود، تعداد login در پیک ۱۶۰/s است. اگر benchmark یک KDF را به‌طور میانگین ۱۰۰ms و 64 MiB به ازای کار فعال نشان دهد، تقریباً ۱۶ اجرای هم‌زمان و حدود 1 GiB حافظه KDF در شرایط ایده‌آل لازم است. ظرفیت واقعی به زمان‌بندی، نرخ تلاش ناموفق و headroom وابسته است. پارامترهای Argon2id باید با سیاست امنیتی و benchmark محیط تعیین شوند. ظرفیت امضای KMS نیز باید برای نرخ صدور توکن اندازه‌گیری شود.

## API Design

| Method / Endpoint | مسئولیت |
| --- | --- |
| `POST /v1/login` | بررسی credential و صدور token pair یا challenge مرحله دوم |
| `POST /v1/login/mfa/verify` | تکمیل challenge MFA یک‌بارمصرف |
| `POST /v1/sessions/refresh` | بررسی و مصرف Refresh Token و صدور token pair جدید |
| `GET /v1/sessions` | فهرست نشست‌های حساب جاری بدون نمایش token یا digest |
| `POST /v1/sessions/{id}:revoke` | لغو نشست خود کاربر |
| `POST /v1/sessions:revoke-all` | لغو نشست‌های حساب جاری |
| `POST /v1/password-reset:request` | پاسخ عمومی و ثبت درخواست بازیابی |
| `POST /v1/password-reset:complete` | بررسی challenge، تغییر رمز و لغو نشست‌ها |
| `GET /.well-known/jwks.json` | انتشار public keys برای بررسی امضا |
| `POST /v1/internal/introspect` | بررسی اعتبار JWT و وضعیت فعلی نشست، مخصوص سرویس مجاز |

ورود یا recovery نامعتبر پاسخ عمومی می‌گیرد تا وجود حساب افشا نشود. درخواست بیش از سهمیه `429` و نشست نامعتبر `401` دریافت می‌کند. سرویس محصول بر اساس تصمیم مجوز خودش ممکن است `403` برگرداند.

## پاسخ معماری با C4

### C1 — System Context

**سؤال:** چه کسانی و چه سیستم‌هایی با سامانه احراز هویت ارتباط دارند؟

</div>

![C1 — System Context Diagram](images/01-context.png)

<div dir="rtl">

| عنصر | مسئولیت |
| --- | --- |
| End User | ورود، MFA، بازیابی رمز و مدیریت نشست |
| Product Client | استفاده از سرویس هویت، Refresh، public keys و بررسی آنلاین نشست از backend مجاز |
| Authentication & Session Service | احراز هویت، صدور توکن، مدیریت نشست و چرخه recovery |
| Key Management Service | نگهداری کلید امضا و حفاظت از secretهای رمزنگاری |
| Email Provider | ارسال ایمیل بازیابی رمز عبور |

### C2 — Container

**سؤال:** سامانه از چه برنامه‌ها و مخزن‌های داده تشکیل شده است؟

</div>

![C2 — Container Diagram](images/02-container.png)

<div dir="rtl">

| Container | فناوری پیشنهادی | مسئولیت |
| --- | --- | --- |
| Auth Web UI | React | صفحات ورود، MFA، بازیابی و مدیریت نشست |
| Authentication API | Spring Boot | اعتبارسنجی هویت، صدور و تمدید token، revocation و introspection |
| Identity & Session DB | PostgreSQL | مرجع authoritative حساب، نشست، digestها، challenge و رویدادهای امنیتی |
| Throttle Store | Redis | شمارنده محدودیت تلاش ورود، MFA، reset و آدرس/حساب |
| Recovery Worker | Java Worker | پردازش کار پایدار بازیابی و ارسال ایمیل |

**دلیل انتخاب معماری:** رابطه حساب و نشست و عملیات refresh به تراکنش و قیدهای یکتا نیاز دارد، پس SQL مرجع وضعیت است. Redis فقط برای throttling است و اعتبار نشست را تعیین نمی‌کند. API بدون وضعیت sticky می‌تواند افقی scale شود. Worker بازیابی مستقل از latency ورود است و کارهایش را از جدول کار پایدار DB برداشت می‌کند.

### C3 — Component Diagram of Authentication API

**سؤال:** اجزای داخلی Authentication API و وابستگی‌های آن کدام‌اند؟

</div>

![C3 — Component Diagram](images/03-component.png)

<div dir="rtl">

| Component | مسئولیت |
| --- | --- |
| Auth Controller | پذیرش درخواست، کنترل schema، دریافت client context و بازگرداندن پاسخ |
| Rate Limit Adapter | کنترل تلاش‌های ورود، MFA و recovery قبل از عملیات پرهزینه |
| Login Orchestrator | هماهنگی بررسی credential و مرحله دوم ورود |
| Credential Verifier | Password KDF و مقایسه hash حساب فعال |
| MFA Challenge Service | ساخت challenge، بررسی TOTP و مصرف یک‌بار آن |
| Session Lifecycle | ایجاد نشست، چرخش Refresh Token، بررسی آنلاین و لغو نشست |
| Session Repository | ارتباط با DB و عملیات اتمیک حساب، نشست، token و challenge |
| Token Issuer | ایجاد opaque refresh secret، محاسبه digest و امضای Access Token |
| Recovery Coordinator | ثبت درخواست recovery، تکمیل یک‌بارمصرف و تغییر رمز با لغو نشست‌ها |

### جریان طراحی ورود، Refresh و خروج

**Login:** پس از rate check، حساب و وضعیت آن از مرجع خوانده می‌شود و hash رمز با KDF بررسی می‌شود. برای حساب ناشناخته نیز رفتار قابل مقایسه‌ای در پاسخ و هزینه پردازش در نظر می‌گیریم تا account enumeration کاهش یابد. اگر MFA فعال باشد، challenge کوتاه‌عمر صادر شده و پس از مصرف یک‌بار challenge و TOTP معتبر، نشست و digest اولین Refresh Token ثبت می‌شوند. Access Token با `kid` مربوط به کلید فعال امضا می‌شود و تنها پس از ثبت موفق نشست به Client داده می‌شود. برای TOTP از قبول مجدد time step مصرف‌شده در همان factor جلوگیری می‌کنیم.

**Refresh:** درخواست به شناسه Client و نشست متصل است. Refresh Token تصادفی با entropy کافی ایجاد شده و HMAC digest آن در DB ذخیره می‌شود. endpoint ابتدا digest ورودی را محاسبه می‌کند. در تراکنش، نشست و credential version را بررسی می‌کند و token فعال را با تغییر وضعیت شرطی مصرف می‌کند. سپس یک digest جدید برای همان نشست درج می‌شود و `last_seen_at` به‌روز می‌شود. قید یکتا حداکثر یک Refresh Token فعال در هر خانواده را تضمین می‌کند. Token pair جدید فقط پس از commit بازگردانده می‌شود. می‌توان JWT نامزد را قبل از commit امضا کرد و فقط پس از موفقیت تراکنش افشا کرد تا خطای امضا قبل از مصرف token آشکار شود.

اگر digest ورودی متعلق به token مصرف‌شده باشد و خانواده هنوز قابل پیگیری باشد، reuse ثبت و کل نشست لغو می‌شود. Client باید refresh هم‌زمان را با single-flight کنترل کند. در این طراحی، اگر commit موفق شود ولی پاسخ refresh گم شود، retry توکن قدیمی باعث لغو خانواده و ورود مجدد می‌شود. این trade-off سخت‌گیرانه، از نگهداری پاسخ خام توکن برای replay جلوگیری می‌کند.

**Logout / Revoke:** نشست و tokenهای فعال در یک تراکنش لغو می‌شوند. محصولات عادی ممکن است JWT از قبل صادرشده را حداکثر تا انقضای پنج‌دقیقه‌ای بپذیرند. برای عملیات حساس، بررسی آنلاین `sid`، وضعیت حساب، انقضا، revocation و credential version الزامی است. اگر این بررسی با موفقیت انجام نشود، عملیات حساس انجام نمی‌شود.

**Password Reset:** Password reset request همیشه پاسخ عمومی می‌دهد و یک کار پایدار بدون token خام ثبت می‌کند. Recovery Worker پس از claim کار، challenge تصادفی کوتاه‌عمر را تولید و فقط digest آن را ذخیره می‌کند؛ مقدار اصلی فقط در حافظه و لینک ارسالی به ایمیل استفاده می‌شود. retry کار نامشخص می‌تواند challenge جدید بسازد و challenge قبلی را نامعتبر کند. rate limit و TTL از تولید بی‌رویه جلوگیری می‌کنند. هنگام تکمیل، مصرف challenge، تغییر password hash، افزایش credential version و لغو نشست‌های قبلی در یک تراکنش ثبت می‌شوند.

### C4 — Code (Class Diagram)

Component انتخاب‌شده: **Session Lifecycle**. `SessionStore` و `TokenFactory` قراردادهای مورد استفاده این جزء هستند. پیاده‌سازی آن‌ها در سطح C3 به Session Repository و Token Issuer مربوط است.

</div>

![C4 — Session Lifecycle Class Diagram](images/04-code-class.png)

<div dir="rtl">

| کلاس / رابط | مسئولیت |
| --- | --- |
| `SessionLifecycleService` | هماهنگی عملیات create، rotate، revoke و introspect |
| `SessionStore` | قرارداد تغییر وضعیت اتمیک نشست و Refresh Token |
| `TokenFactory` | قرارداد تولید secret، محاسبه digest و آماده‌سازی JWT |
| `Session` | مدل نشست و اعتبار زمانی و وضعیت لغو |
| `RefreshTokenRecord` | رکورد token با digest، وضعیت و زمان مصرف |
| `RotationOutcome` | نتیجه منطقی عملیات rotation: موفق، نامعتبر یا reuse |

### طراحی دیتابیس — ERD

</div>

![ERD — Authentication and Session Data Model](images/05-database-erd.png)

<div dir="rtl">

| جدول | مسئولیت و قید مهم |
| --- | --- |
| `ACCOUNT` | حساب و password hash خودتوصیف شامل salt و پارامتر KDF؛ `email_norm` یکتا |
| `MFA_FACTOR` | عامل مرحله دوم؛ secret TOTP به‌صورت رمزنگاری‌شده و آخرین time step پذیرفته‌شده |
| `AUTH_SESSION` | نشست وابسته به کاربر و Client، انقضای مطلق، عدم فعالیت و revocation |
| `REFRESH_TOKEN` | digest یکتا، تاریخچه مصرف و ارتباط با خانواده نشست |
| `ONE_TIME_CHALLENGE` | challenge MFA یا بازیابی با digest یکتا، انقضا، تلاش و مصرف یک‌بار |
| `RECOVERY_JOB` | کار پایدار ارسال ایمیل بازیابی؛ حاوی شناسه کاربر و وضعیت تلاش، بدون secret خام |
| `SECURITY_EVENT` | رویداد امنیتی با شناسه حساب و نشست در صورت وجود |

طول نشست مطلق به‌صورت `absolute_expires_at` و عدم فعالیت از `last_seen_at` و سیاست inactivity محاسبه می‌شود. `credential_version` در حساب و نشست برای رد نشست قبلی پس از تغییر credential به کار می‌رود. `rotated_from_id` در جدول Refresh Token یک FK خودارجاع اختیاری است. برای هر session حداکثر یک رکورد `ACTIVE` با partial unique index خواهیم داشت و همه digestها یکتا هستند. مصرف token یا challenge با update شرطی روی وضعیت فعال، انقضا و نسخه معتبر انجام می‌شود.

روابط نمونه: هر حساب ۰ تا N نشست یا MFA Factor دارد. هر نشست ۰ تا N Refresh Token در طول عمر نگه می‌دارد. هر challenge و job متعلق به یک حساب‌اند. Security Event می‌تواند برای تلاش ورود با حساب ناشناخته ثبت شود، بنابراین FKهای حساب و نشست اختیاری هستند. به دلیل استقلال نگهداری audit، پاک‌سازی داده‌های شخصی مطابق سیاست retention و بدون حذف ناخواسته شواهد انجام می‌شود.

## Security, Reliability & Observability

| موضوع | راهکار پیشنهادی |
| --- | --- |
| Credential Storage | Argon2id با salt تصادفی و پارامترهای benchmarkشده، بازه مهاجرت KDF و secretهای جداگانه؛ رمز خام ذخیره نمی‌شود |
| Token Protection | Refresh Token opaque و digest کلیددار، کلیدهای digest و امضا جدا و نگهداری در KMS/Vault؛ JWT کوتاه‌عمر و بررسی issuer/audience/expiry/algorithm |
| Key Rotation | انتشار کلید عمومی جدید پیش از استفاده از آن و نگهداری کلید قبلی تا پایان بازه اعتبار JWT به‌علاوه clock skew مجاز |
| Web Clients | refresh credential در cookie با Secure، HttpOnly و سیاست SameSite مناسب؛ کنترل CSRF برای عملیات وابسته به cookie؛ عدم قرار دادن token در URLهای عمومی |
| Mobile / Backend Clients | ذخیره credential در secure storage یا BFF و احراز هویت سرویس برای introspection؛ TLS در تمام مسیرها |
| Password Recovery | پاسخ عمومی، محدودسازی، challenge یک‌بارمصرف؛ عدم خروج token از log، analytics یا referer، و حذف فوری challenge پس از مصرف منطقی |
| Rate Limiting | سهمیه ترکیبی حساب و IP با TTL و سقف تلاش؛ در خرابی Redis ورود/refresh به مسیر محدود محافظه‌کارانه یا خطای قابل‌تکرار می‌روند |
| Consistency | transaction و قیدهای SQL در rotation و revocation؛ introspection حساس از replica عقب‌افتاده یا کش قدیمی استفاده نمی‌کند |
| Availability | چند نمونه API، DB تکرارشده با failover بدون پذیرش وضعیت لغوشده قدیمی؛ recovery job پایدار، Retry محدود، lease و backoff |
| Observability | p95/p99 هر endpoint، نرخ login ناموفق، reuse، تعداد revocation، KDF saturation، KMS latency/error، DB contention و queue age |

رمز عبور، TOTP خام، Refresh Token، لینک reset و header Authorization در log و trace ثبت نمی‌شوند. TOTP seed موردنیاز برای verification در DB رمزنگاری‌شده است؛ سرویس مجاز آن را فقط در فرایند بررسی رمزگشایی می‌کند. Access Token خود یک credential حساس است و محتوای آن نباید شامل اطلاعات شخصی غیرضروری یا مجوزهای بلندمدت باشد.

## سؤال‌های تکمیلی Technical Team Lead

1. **دو refresh هم‌زمان با یک token چه اتفاقی می‌افتد؟** یکی در تراکنش موفق می‌شود؛ تلاش دوم reuse محسوب شده و خانواده طبق سیاست سخت‌گیرانه لغو می‌شود. client single-flight، unique constraint و آزمون race ضروری است.
2. **آیا logout می‌تواند JWT موجود را بلافاصله نامعتبر کند؟** برای مسیرهای اعتبارسنجی کاملاً محلی خیر؛ در این طراحی اثر آن تا TTL کوتاه JWT محدود است. مسیر حساس وضعیت authoritative نشست را آنلاین بررسی می‌کند.
3. **اگر DB یا KMS unavailable شود چه تصمیمی می‌گیرید؟** صدور token جدید و تغییر وضعیت authoritative بدون موفقیت لازم انجام نمی‌شود. محصول عادی ممکن است JWT معتبر موجود را تا انقضا بررسی کند. عملیات حساس در نبود بررسی معتبر رد می‌شود.
4. **آیا وجود کاربر در Access Token برای اجرای عملیات مالی کافی است؟** باید مجوز Role/Permission و مالکیت منبع توسط سرویس RBAC/Authorization یا لایه کسب‌وکار بررسی شود و در صورت نیاز اعتبار نشست آنلاین کنترل گردد.

### برنامه اعتبارسنجی و تست

- تست بار login/refresh/introspection در Average و Peak RPS و اندازه‌گیری زمان KDF و امضای KMS.
- race بین refresh و revoke، refresh تکراری، قطع پاسخ پس از commit و خرابی DB بین مصرف و درج replacement.
- login با حساب غیرفعال، MFA challenge تکراری، TOTP replay، challenge منقضی و reset هم‌زمان با login/refresh.
- JWT با الگوریتم، issuer، audience، امضا و expiry نامعتبر، همچنین rollover کلید و درخواست بین Clientهای متفاوت.
- تست abuse برای login/reset و کنترل اینکه log، trace و exception حاوی secret یا token نیستند.
- تست failover مرجع نشست و بررسی اینکه نشست لغوشده به علت stale replica دوباره معتبر نمی‌شود.

## نکته امتحانی

Authentication یک مسئله امنیتی و مدیریت state است. چالش مهم Team Lead هنگام انتخاب JWT محلی، Refresh Token Rotation، DB و policy revocation این است که هزینه تصمیم، latency، دسترس‌پذیری و زمان اثر لغو را شفاف و قابل اندازه‌گیری تعریف کند. RBAC همچنان مسئول تعیین مجوز عملیات است.

[بازگشت به فهرست قابلیت‌های مشترک](../README.md)

</div>
