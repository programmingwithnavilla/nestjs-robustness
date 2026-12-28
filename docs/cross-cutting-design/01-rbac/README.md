<div dir="rtl">

# طراحی سامانه Role & Permission — RBAC

**سطح:** Technical Team Lead · **محور:** کنترل دسترسی چندمستاجری، تفکیک Authentication/Authorization و ابطال مجوز

## صورت مسئله

یک محصول سازمانی چندمستاجری (Multi-tenant) شامل ماژول‌های سفارش، مالی و پشتیبانی است. هر سازمان مدیر و اعضای مستقل دارد. مدیر می‌تواند نقش‌هایی مانند Finance Viewer و Order Approver بسازد، مجوزهای مشخصی به نقش بدهد و نقش را فقط برای همان سازمان یا یک منبع مشخص به کاربر تخصیص دهد. سرویس‌های محصول باید قبل از دسترسی به منابع، مجاز بودن عملیات را از سامانه کنترل دسترسی بررسی کنند.

مثال: علی ممکن است در سازمان A اجازه تأیید سفارش داشته باشد، ولی در سازمان B فقط مشاهده‌کننده باشد. یا نقش Order Approver فقط روی سفارش‌های یک منبع مشخص معتبر باشد.

### دامنه و فرض‌های طراحی

- **Authentication** بر عهده Identity Provider مورداعتماد (IdP) است. سرویس RBAC کلمه عبور را مدیریت نمی‌کند؛ توکن امضاشده، issuer، audience، زمان انقضا و شناسه subject را اعتبارسنجی می‌کند.
- **Authorization** وظیفه سامانه RBAC است: آیا subject در tenant مشخص اجازه انجام action روی resource مشخص را دارد؟
- نقش‌ها به‌ازای tenant تعریف می‌شوند. کاتالوگ Permissionها مانند `order:read` و `order:approve` توسط سامانه تعریف شده است.
- تخصیص نقش می‌تواند در سطح کل tenant یا یک resource باشد. تصمیم پیش‌فرض Deny است و در این نسخه نقش سلسله‌مراتبی یا explicit deny نداریم.
- سرویس مالک منبع، مشخصات معتبر آن از جمله tenant و شناسه را از دیتابیس خودش می‌خواند. RBAC این زمینه را فقط از سرویس احراز هویت‌شده می‌پذیرد، نه از ادعای مستقیم کاربر.

## تحلیل نیازمندی‌ها

### Functional Requirements

- ساخت، ویرایش و غیرفعال‌کردن Role در محدوده tenant.
- افزودن و حذف Permission از Role.
- تخصیص یا لغو نقش برای عضو فعال در یک scope مجاز.
- بررسی تصمیم Allowed/Denied بر اساس subject، tenant، action و resource.
- ابطال دسترسی، تغییر نسخه سیاست و نگهداری تاریخچه تغییرات مدیریتی.

### Non-Functional Requirements / SLO

| نیازمندی | هدف فرضی آزمون |
|---|---|
| Latency | p95 تصمیم مجوز داخلی کمتر از 30ms در بار تعریف‌شده |
| Availability | 99.95٪ دسترس‌پذیری مسیر Authorization |
| Consistency | بررسی تازه بعد از commit لغو نقش باید نسخه جدید را ببیند |
| Security | جداسازی tenant در تمام کوئری‌ها، cache keyها و تصمیم‌ها |
| Auditability | تمام تغییرات مدیریتی و تصمیم‌های الزاماً حسابرسی‌شونده قابل پیگیری باشند |
| Scalability | توسعه افقی Decision API و کنترل Tenant پرترافیک |

### Traffic & Capacity — Read/Write Ratio

- Read برابر بررسی مجوز و Write برابر تغییر عضو، نقش، مجوز یا تخصیص است. میانگین فرضی 6,000 Read/s و 30 Write/s و پیک 30,000 Read/s و 150 Write/s است؛ نسبت `Read:Write = 200:1`.
- اگر هر تغییر مدیریتی به‌طور متوسط 1,200 B داده پایدار (شامل ثبت منطقی تغییر و audit) ایجاد کند، رشد منطقی روزانه برابر `30 × 86,400 × 1,200 = 3.1104 GB/day` است.
- فرض کنیم حدود ۱٪ تصمیم‌ها به‌عنوان تصمیم حساس یا نمونه حسابرسی، رکورد پایدار 400 B داشته باشند: `6,000 × 0.01 × 86,400 × 400 = 2.0736 GB/day`. مجموع این دو بخش 5.184 GB/day و برای ۹۰ روز حدود 466.56 GB منطقی است؛ ایندکس، Replica و تغییرات واقعی اندازه رکورد جدا هستند. اگر سیاست حسابرسی همه تصمیم‌ها را الزامی کند، این برآورد باید افزایش یابد.
- فرض اندازه payload تصمیم: درخواست 700 B و پاسخ 250 B؛ payload مدیریت: درخواست 800 B و پاسخ 300 B. در پیک، ورودی حدود `30,000 × 700 + 150 × 800 = 21.12 MB/s` و خروجی حدود `30,000 × 250 + 150 × 300 = 7.545 MB/s` است. سربار TLS/HTTP و ارتباط‌های داخلی در این محاسبه نیست.
- برای تخمین کش، با 5,000 سازمان و 100 عضو فعال در هر سازمان و snapshot متوسط 2 KB، حدود 1 GB داده منطقی کش لازم است؛ overhead، eviction و تکثیر باید با تست بار تعیین شوند.

## سطح ۱: C1 — System Context

</div>

![C1 — RBAC System Context](images/01-context.png)

<div dir="rtl">

| عنصر | نوع | مسئولیت |
|---|---|---|
| Tenant Administrator | Person | تعریف نقش و تخصیص دسترسی در سازمان خودش |
| Resource Service | External System | دریافت درخواست کاربر، تأیید metadata منبع و استعلام مجوز |
| Identity Provider | External System | احراز هویت و ارائه توکن و کلید عمومی معتبر |
| RBAC Authorization System | Software System | مدیریت سیاست دسترسی و محاسبه اجازه یا عدم اجازه |

## سطح ۲: C2 — Container

</div>

![C2 — RBAC Container Diagram](images/02-container.png)

<div dir="rtl">

| Container | فناوری نمونه | مسئولیت |
|---|---|---|
| Admin Console | React SPA | مدیریت نقش، Permission و Role Binding |
| Management API | Java / Spring Boot | اعتبارسنجی دسترسی مدیر، تغییر سیاست و افزایش نسخه به‌صورت اتمیک |
| Decision API | Java / Spring Boot | بررسی درخواست مجوز به‌صورت هم‌زمان |
| Policy Database | PostgreSQL | مرجع قطعی عضویت، نقش، مجوز، نسخه سیاست و audit |
| Snapshot Cache | Redis | کش snapshot تغییرناپذیر و نسخه‌دار برای سرعت تصمیم |

### مسیر تغییر سیاست (Write Path)

مدیر از طریق Admin Console درخواست می‌دهد. Management API توکن و محدوده tenant را بررسی می‌کند؛ مجوز مدیریت و حدود اختیارات مدیر را با نسخه جاری سیاست کنترل می‌کند. در تراکنش، تغییر Role/Binding، افزایش `policy_version` و ثبت audit با هم commit می‌شوند. در تغییرات هم‌زمان، قفل یا کنترل نسخه روی رکورد tenant به جلوگیری از ناهماهنگی کمک می‌کند. مدیر نباید بتواند مجوز مدیریتی خارج از اختیار تفویض‌شده خودش ایجاد کند؛ بررسی و تغییر نسخه در همان تراکنش هماهنگ می‌شوند.

### مسیر بررسی مجوز (Read Path)

1. Resource Service کاربر و منبع را احراز هویت/شناسایی کرده و tenant منبع را از داده معتبر خودش مشخص می‌کند.
2. Decision API هویت سرویس فراخوان، توکن کاربر و metadata قابل اعتماد منبع را کنترل می‌کند.
3. نسخه قطعی فعلی tenant از Policy Database با خواندن سازگار گرفته می‌شود.
4. کش با کلید `rbac:{tenant_id}:{policy_version}:{subject}` بررسی می‌شود. در Cache Miss، نسخه و داده سیاست با یک read snapshot سازگار بازخوانی می‌شوند؛ snapshot نسخه جدید نباید زیر کلید نسخه قدیمی ذخیره شود.
5. Policy Evaluator عضویت فعال، نقش معتبر، Permission و scope منبع را بررسی می‌کند. نبود هر شرط به Deny منجر می‌شود.
6. Resource Service اجازه را برای همان subject، action و resource اجرا می‌کند و نتیجه را برای عملیات حساس مجدداً نزدیک به لحظه انجام بررسی می‌کند.

پس از لغو نقش، نسخه سیاست تغییر می‌کند و snapshot قدیمی دیگر در بررسی تازه معتبر نیست. حذف کش قدیمی برای مدیریت حافظه مفید است، اما صحت ابطال به موفقیت یک پیام invalidation وابسته نیست.

## سطح ۳: C3 — Component

</div>

![C3 — Decision API Component Diagram](images/03-component.png)

<div dir="rtl">

Container انتخاب‌شده: **Decision API**

| Component | مسئولیت |
|---|---|
| Authorization Controller | پذیرش درخواست ساختاریافته بررسی مجوز |
| Trusted Context Resolver | احراز هویت سرویس، اعتبارسنجی claims و ساخت context معتبر |
| Decision Coordinator | هماهنگی دریافت snapshot، ارزیابی، حسابرسی لازم و پاسخ |
| Policy Snapshot Reader | خواندن نسخه جاری و بارگذاری snapshot سازگار از کش یا DB |
| Policy Evaluator | بررسی نقش، Permission، عضویت و scope و تولید تصمیم |
| Decision Audit Writer | ثبت تصمیم‌هایی که طبق سیاست الزام حسابرسی دارند و نمونه‌گیری سایر موارد |

درخواست مجوز باید action و resource را صریحاً مشخص کند. Policy Evaluator مجوز یک نقش tenant دیگر یا scope غیرمرتبط را به حساب نمی‌آورد. Default Deny باید حتی هنگام وجود داده ناقص یا خطای اعتبارسنجی اعمال شود. خطای زیرساختی نیز با پاسخ متمایز از Deny معمولی به سرویس فراخوان گزارش می‌شود.

## سطح ۴: C4 — Code

</div>

![C4 — Policy Evaluator Class Diagram](images/04-code-class.png)

<div dir="rtl">

Component انتخاب‌شده: **Policy Evaluator**

| کلاس | مسئولیت |
|---|---|
| PolicyEvaluator | اجرای قواعد و بازگرداندن تصمیم |
| AccessContext | subject، tenant، action، resource_type و resource_id معتبر |
| PolicySnapshot | داده ثابت عضویت، Permissionها و Role Bindingها در یک نسخه |
| ScopeMatcher | تطبیق scope نقش با منبع واقعی |
| AccessDecision | نتیجه، دلیل و نسخه سیاست تصمیم |

قاعده ساده:

1. tenant کاربر/عضویت، tenant snapshot و tenant منبع مطابق باشند.
2. عضویت و نقش فعال باشند.
3. Permission مربوط به action و نوع منبع در یکی از نقش‌های قابل اعمال وجود داشته باشد.
4. scope نقش با منبع تطبیق داشته باشد؛ در غیر این صورت Deny.

**مثال:** درخواست `order:approve` برای Order-123 تنها زمانی Allowed است که نقش فعال کاربر در همان tenant دارای Permission تأیید سفارش باشد و scope آن Order-123 را پوشش دهد.

## ERD — طراحی پایگاه داده

</div>

![RBAC Entity Relationship Diagram](images/05-database-erd.png)

<div dir="rtl">

| جدول | مسئولیت و قید مهم |
|---|---|
| TENANT | سازمان، وضعیت و نسخه monotonic سیاست |
| MEMBERSHIP | ارتباط subject معتبر با tenant؛ یکتایی (tenant_id, issuer, subject_id) |
| ROLE | نقش متعلق به tenant؛ نام نقش در هر tenant یکتا |
| PERMISSION | کاتالوگ action به‌همراه resource_type؛ ترکیب یکتا |
| ROLE_PERMISSION | رابطه چندبه‌چند Role و Permission |
| ROLE_BINDING | تخصیص Role به Membership با scope مشخص |
| AUDIT_EVENT | actor، action، resource، outcome، نسخه سیاست و زمان رخداد |

- FKهای مرکب `(tenant_id, role_id)` و `(tenant_id, member_id)` مانع پیوند اتفاقی رکوردهای tenant متفاوت می‌شوند. محدودیت‌های یکتا برای ترکیب شناسه‌ها در DB تعریف می‌شوند.
- یک Role Binding یا scope سطح TENANT دارد و شناسه منبع تهی است، یا scope سطح RESOURCE دارد و resource_type/resource_id معتبر دارد. قید CHECK و کلید یکتای scope نرمال‌شده جلوی تخصیص تکراری را می‌گیرند.
- Permission تعریف یک عمل مجاز است. وجود Permission بدون Role Binding مجوز کاربر ایجاد نمی‌کند.
- resource_id متعلق به سرویس مالک منبع است و اعتبار آن از metadata مورداعتماد آن سرویس تعیین می‌شود.

## API Design

| Method / Endpoint | کاربرد |
|---|---|
| POST /v1/tenants/{tenantId}/roles | ایجاد نقش در tenant |
| PUT /v1/tenants/{tenantId}/roles/{roleId}/permissions | تنظیم Permissionهای نقش با کنترل نسخه |
| POST /v1/tenants/{tenantId}/bindings | تخصیص نقش به عضو با scope معتبر |
| DELETE /v1/tenants/{tenantId}/bindings/{bindingId} | لغو تخصیص نقش |
| POST /v1/authorize | بررسی action روی resource برای subject مورداعتماد |

نمونه درخواست بررسی شامل `tenant_id`، `action`، `resource_type`، `resource_id` و `resource_tenant_id` است. subject از توکن معتبر و context احراز هویت‌شده استخراج می‌شود. پاسخ شامل `allowed`، `reason_code` و `policy_version` است. تصمیم Allow مجوز عمومی برای منابع دیگر ایجاد نمی‌کند.

تغییرات مدیریتی باید با Idempotency Key یا کنترل نسخه قابل تکرار ایمن باشند. سرویس مالک منبع در پاسخ نهایی به کاربر در صورت درخواست غیرمجاز، وضعیت مناسب مانند HTTP 403 را می‌دهد.

## پاسخ به نیازمندی‌های غیرعملکردی

| نیازمندی | راهکار |
|---|---|
| Performance | Snapshot کش‌شده، ایندکس tenant/member/role و حداقل یک lookup قطعی نسخه؛ ظرفیت DB با بار 30k check/s آزمایش شود |
| Consistency | افزایش policy_version در تراکنش تغییر، خواندن سازگار نسخه جاری و cache key نسخه‌دار |
| Availability | Decision API چند نمونه، timeout کوتاه، cache miss از DB؛ عدم تأیید دسترسی حساس در نبود نسخه معتبر |
| Security | هویت سرویس، توکن معتبر، tenant-aware query و FK، scope matching، عدم اعتماد به header دلخواه و default deny |
| Auditability | ثبت همه تغییرات مدیریتی در همان تراکنش؛ ثبت تصمیم‌های مشمول سیاست قبل از Allow در مسیر حساس |
| Observability | نرخ Allow/Deny/Error، p95/p99 تصمیم، cache hit، زمان read نسخه، تأخیر ابطال و نرخ دسترسی cross-tenant ردشده |

**Trade-off:** خواندن نسخه قطعی برای هر تصمیم، هزینه و فشار DB دارد ولی از stale authorization پس از commit لغو نقش جلوگیری می‌کند. برای عملیات کم‌خطر می‌توان پنجره stale مشخص تعریف کرد؛ برای عملیات حساس همان lookup قطعی معتبر باقی می‌ماند. نسخه‌دار کردن کش تضمین نمی‌کند درخواستی که پیش از لغو مجاز شده، حتماً پیش از commit لغو تمام شده باشد. برای جلوگیری کامل از race بین بررسی و تغییر منبع حساس، مالک منبع باید از fencing مبتنی بر نسخه یا هماهنگی اتمیک مناسب استفاده کند.

## سؤال تکمیلی Technical Team Lead و تست

- **مدیر نقش را لغو می‌کند ولی Redis هنوز نسخه قبلی را دارد. چه می‌شود؟** درخواست جدید نسخه قطعی جدید را می‌خواند و کلید کش قدیمی را استفاده نمی‌کند. اگر نسخه جدید از DB قابل دریافت نباشد، عملیات حساس تأیید نمی‌شود.
- **کاربر سازمان A به شناسه منبع سازمان B درخواست می‌دهد.** حتی اگر نام Role و Permission یکسان باشد، context منبع و عضویت در tenant B تطبیق ندارند؛ تصمیم Deny است.
- **کاربر اجازه approve دارد ولی resource فقط در scope دیگری است.** ScopeMatcher نقش را قابل اعمال نمی‌داند.
- **تست صحت:** ماتریس Role و Permission، tenant isolation، resource scope، تغییر نقش هم‌زمان، Cache Miss وسط تغییر نسخه و تلاش مدیر برای privilege escalation.
- **تست خرابی و ظرفیت:** قطع Redis، عدم دسترسی DB، تغییر کلید IdP، بار پیک 30k بررسی بر ثانیه و اندازه‌گیری p95، خطای تصمیم و زمان مؤثر شدن لغو.

</div>
