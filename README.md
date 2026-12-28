# 2M COLLECTION

متجر إلكتروني بالعربية والإنجليزية مع لوحة تحكم. الواجهة ملفات ثابتة، والبيانات والحماية في Supabase.

| الملف | الوظيفة |
|---|---|
| `index.html`, `assets/` | واجهة المتجر |
| `admin/` | لوحة التحكم |
| `config.js` | رابط Supabase والمفتاح العام (publishable) فقط، ورابط الموقع |
| `supabase/setup.sql` | الجداول والصلاحيات ووظائف الخادم والمحتوى الأساسي |
| `supabase/update-01-watches-sunglasses.sql` | تحديث لقاعدة أُنشئت قبل إضافة قسمي الساعات والنظارات ونصوص السياسات. القاعدة الجديدة لا تحتاجه |
| `supabase/update-01-backup.sql`, `update-01-rollback.sql` | نسخة احتياطية تُشغَّل قبل التحديث، وملف للتراجع عنه |
| `scripts/build.mjs` | يجهز `dist/` للنشر: صفحات SEO وsitemap.xml وrobots.txt |
| `functions/` | صفحة المنتج الجديد في جوجل ومعاينات واتساب قبل النشر التالي (Cloudflare Pages) |
| `tests/api.test.mjs` | اختبارات الأسعار والطلبات والحماية على قاعدة محلية فقط |

## الإعداد (مرة واحدة)

1. مشروع Supabase جديد باسم 2M COLLECTION، ثم تشغيل `supabase/setup.sql` كاملًا في SQL Editor.
2. Authentication > Sign In / Providers: إيقاف التسجيل العام للمستخدمين (Allow new users to sign up).
3. Authentication > Users > Add user: إنشاء حساب المدير ببريد وكلمة مرور قوية.
4. في SQL Editor، مع كتابة بريد المدير:
   `insert into public.admin_users(user_id) select id from auth.users where email = 'ADMIN_EMAIL';`
5. كتابة Project URL ومفتاح publishable في `config.js`. ممنوع وضع مفتاح secret أو service_role.
6. من لوحة التحكم `/admin/`: بيانات الدفع، أسعار الشحن، بيانات الشركة، ثم المنتجات.

التعديلات من لوحة التحكم تظهر في الموقع فور الحفظ. صفحات جوجل ومعاينات الروابط تتحدث مع النشر التالي.

## النشر (بعد الموافقة النهائية فقط)

لا يوجد نشر تلقائي من هذا المستودع. فرع `main` ما زال يعرض الموقع القديم، ولا يُدمج فيه شيء قبل الموافقة.

إعدادات استضافة Cloudflare Pages المجانية بحساب باسم المتجر:

| الإعداد | القيمة |
|---|---|
| Production branch | الفرع المعتمد للنشر |
| Framework preset | None |
| Build command | `node scripts/build.mjs` |
| Build output directory | `dist` |
| `SITE_URL` | رابط الموقع النهائي وفي آخره `/` |
| `NODE_VERSION` | `22` |
| `TRIAL_PASSWORD` | كلمة مرور لفتح النسخة التجريبية (نوعها Secret). بدونها لا يفتح الموقع لأحد |
| `SITE_OPEN` | لا تُضاف إلا يوم الإطلاق بقيمة `yes`، ثم إعادة النشر |

عند تغيير النطاق لاحقًا يكفي تعديل `SITE_URL` وإعادة النشر.

## ملاحظات

- الطلب يحجز المخزون عند تسجيله، وإلغاؤه من لوحة التحكم يعيده.
- المحافظة بدون سعر شحن لا تقبل طلبات، ولا تُقبل طلبات قبل تفعيل طريقة دفع.
- `robots.txt` لا تقرؤه محركات البحث إلا في جذر النطاق، لذلك يعمل مع نطاق خاص، بينما sitemap يُضاف يدويًا في Search Console في كل الحالات.
- شروط GitHub Pages لا تسمح باستضافة المتاجر الإلكترونية. مجلد `dist/` يعمل على أي استضافة ملفات ثابتة تعرض `404.html` للروابط غير الموجودة، مع ضبط `SITE_URL`.
- نصوص الشحن والاستبدال والخصوصية والشروط مكتوبة وفق قانون حماية المستهلك 181 لسنة 2018، ومراجعة محامٍ لها مستحسنة قبل الإطلاق.
- الخطوط Marcellus وAlexandria وIBM Plex Sans Arabic برخصة SIL OFL.

- صورة البنر والأقسام المرفقة (`assets/img/hero*.webp` و`accessories.webp`) مولدة بالذكاء الاصطناعي لموديل غير حقيقية، والإكسسوارات فيها ليست من منتجات المتجر. تُستبدل من لوحة التحكم.

## الاختبار المحلي

`supabase start`، ثم تشغيل `supabase/setup.sql`، ثم إنشاء `admin@test.local` (مدير) و`other@test.local` بكلمة المرور `Test-pass-12345`، ثم `PK=<publishable> node --test tests/api.test.mjs`.
