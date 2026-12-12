# دليل تشغيل ورفع مشروع "موعد" خطوة بخطوة

## الجزء الأول: تجهيز جهازك (مرة واحدة)

1. ثبّت **Node.js 24 LTS** من https://nodejs.org (مهم: NestJS 12 لا يعمل مع الإصدارات الأقدم).
2. ثبّت **Git** من https://git-scm.com
3. ثبّت **VS Code**.
4. تأكد من التثبيت:

```bash
node -v    # يجب أن يظهر v24.x
npm -v
git --version
```

## الجزء الثاني: قواعد البيانات على الكلاود (مجانية)

### PostgreSQL على Neon
1. ادخل https://neon.tech وسجّل بحساب GitHub.
2. أنشئ مشروعاً جديداً (اختر أقرب منطقة، مثلاً Frankfurt).
3. انسخ **Connection string**، يكون بهذا الشكل:
   `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`

### MongoDB على Atlas
1. ادخل https://www.mongodb.com/atlas وأنشئ Cluster مجاني **M0**.
2. من **Database Access** أنشئ مستخدماً وكلمة مرور.
3. من **Network Access** أضف `0.0.0.0/0` (للسماح لـ Render بالاتصال).
4. من **Connect → Drivers** انسخ الرابط وأضف اسم القاعدة `mawid` قبل علامة `?`:
   `mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/mawid?retryWrites=true&w=majority`

### خدمة الإيميل Resend
1. ادخل https://resend.com وسجّل.
2. من **API Keys** أنشئ مفتاحاً وانسخه.
3. ملاحظة: في الحساب المجاني بدون دومين خاص، Resend يرسل فقط إلى **إيميلك المسجّل عندهم**. لذلك للتجربة في الفيديو سجّل حساب مراجع في التطبيق بنفس إيميلك.

## الجزء الثالث: التشغيل على جهازك

```bash
# فك الضغط وادخل المجلد
cd mawid/backend
cp .env.example .env
```

افتح ملف `backend/.env` وعدّل:

```env
DATABASE_URL=<رابط Neon>
DB_SSL=true
MONGO_URI=<رابط Atlas>
JWT_SECRET=<أي نص طويل عشوائي>
RESEND_API_KEY=<مفتاح Resend>
```

ثم:

```bash
npm install
npm run seed          # يضيف البيانات التجريبية مرة واحدة
# npm run seed:reset  # ⚠ يحذف كل البيانات ثم يضيف البيانات التجريبية من جديد
npm run start:dev     # افتح http://localhost:4000/api/health
```

يجب أن ترى `"sql":"up","nosql":"up"`.

في نافذة Terminal ثانية:

```bash
cd mawid/frontend
cp .env.example .env.local
npm install
npm run dev           # افتح http://localhost:3000
```

سجّل الدخول بـ `admin@mawid.ps` وكلمة المرور `Password123`.

### تشغيل الاختبارات

```bash
cd backend
npm test              # اختبارات الوحدة (لا تحتاج قاعدة بيانات)
```

لاختبارات e2e تحتاج قاعدة PostgreSQL **فارغة** خاصة بالاختبار (لأنها تمسح الجداول). أنشئ Branch جديد في Neon اسمه `test` وشغّل:

```bash
DATABASE_URL=<رابط قاعدة الاختبار> npm run test:e2e
```

## الجزء الرابع: رفع الكود على GitHub

الدكتور يطلب **commit history له معنى**، لذلك ارفع المشروع على مراحل وليس دفعة واحدة:

```bash
cd mawid
git init
git add README.md render.yaml docs samples .gitignore
git commit -m "docs: project overview and deployment guide"

git add backend/package.json backend/package-lock.json backend/tsconfig*.json backend/nest-cli.json backend/.env.example backend/.gitignore backend/.nvmrc backend/src/main.ts backend/src/setup-app.ts backend/src/app.module.ts backend/src/config backend/src/database
git commit -m "feat(api): NestJS project structure, config, SQL + MongoDB connections"

git add backend/src/common
git commit -m "feat(api): guards, middleware, interceptors, exception filter, decorators"

git add backend/src/modules/auth backend/src/modules/users
git commit -m "feat(api): JWT authentication and role-based user management"

git add backend/src/modules
git commit -m "feat(api): services, schedules, appointments, invoices, integrations, dashboard"

git add backend/test
git commit -m "test(api): unit and e2e tests"

git add frontend
git commit -m "feat(web): Next.js client with dashboard, booking workflow and preferences"
```

بعدها أنشئ Repository جديداً على GitHub (Public) ونفّذ الأوامر التي يعطيك إياها GitHub:

```bash
git branch -M main
git remote add origin https://github.com/<اسمك>/mawid.git
git push -u origin main
```

> ⚠️ لا ترفع ملف `.env` أبداً (فيه كلمات السر). الـ `.gitignore` يمنع ذلك.

## الجزء الخامس: رفع الـ API على Render

1. ادخل https://render.com وسجّل بحساب GitHub.
2. **New → Blueprint** واختر الـ Repository (سيقرأ ملف `render.yaml` تلقائياً).
3. سيطلب منك قيم المتغيرات:
   - `DATABASE_URL` ← رابط Neon
   - `MONGO_URI` ← رابط Atlas
   - `CORS_ORIGINS` ← رابط الواجهة على Vercel (ضع مؤقتاً `http://localhost:3000` وعدّله بعد الخطوة التالية)
   - `APP_URL` ← نفس رابط الواجهة على Vercel (يُستخدم في رابط "نسيت كلمة المرور" داخل الإيميل)
   - `RESEND_API_KEY` ← مفتاح Resend
4. انتظر حتى يكتمل البناء، ثم افتح: `https://mawid-api.onrender.com/api/health`
5. `SEED_DEMO=true` يضيف البيانات التجريبية تلقائياً في أول تشغيل.

> ملاحظة: الخطة المجانية في Render "تنام" بعد 15 دقيقة بدون استخدام، وأول طلب بعدها يأخذ حوالي 50 ثانية. افتح رابط health قبل تسجيل الفيديو بدقيقة.

## الجزء السادس: رفع الواجهة على Vercel

1. ادخل https://vercel.com وسجّل بحساب GitHub.
2. **Add New → Project** واختر الـ Repository.
3. **Root Directory**: اختر `frontend`.
4. **Environment Variables**:
   - `NEXT_PUBLIC_API_URL` = `https://mawid-api.onrender.com/api`
   - `NEXT_PUBLIC_TIMEZONE` = `Asia/Hebron`
5. اضغط **Deploy**.
6. ارجع إلى Render وعدّل `CORS_ORIGINS` و `APP_URL` ليكونا رابط Vercel (مثلاً `https://mawid.vercel.app`) ثم **Manual Deploy**.

> **عن التذكيرات المجدولة:** مهمة التذكير تعمل كل 30 دقيقة داخل السيرفر، لكن خطة Render المجانية تُنيم السيرفر بعد 15 دقيقة بدون زيارات، فلا تعمل وهو نائم. للعرض في الفيديو استخدم زر/طلب التشغيل اليدوي `POST /api/appointments/reminders/run` (للأدمن). وللاستخدام الحقيقي: خطة مدفوعة، أو خدمة مجانية مثل cron-job.org تفتح رابط `/api/health` كل 10 دقائق ليبقى السيرفر مستيقظاً.

## الجزء السابع: قائمة فحص قبل التسليم

- [ ] رابط Vercel يفتح وتسجيل الدخول يعمل بالأدوار الثلاثة
- [ ] `/api/health` يعرض `sql: up` و `nosql: up`
- [ ] حجز موعد يُرسل إيميلاً (افحص صندوق بريدك + صفحة الإشعارات تعرض `✉ sent`)
- [ ] صفحة الحجز تعرض التاريخ الهجري (من خدمة Aladhan)
- [ ] الموقع يعمل على الموبايل
- [ ] الروابط الثلاثة (التطبيق، GitHub، الفيديو) في التقرير
- [ ] التطبيق يبقى شغالاً شهراً بعد التسليم

## خطة الفيديو (5–7 دقائق)

| الوقت | المحتوى |
|---|---|
| 0:00–0:45 | المشكلة والمستخدمون والأدوار الثلاثة |
| 0:45–2:00 | المراجع يحجز موعداً: اختيار الخدمة → الطبيب → الأوقات المتاحة → عرض السعر → تأكيد → الإيميل |
| 2:00–3:00 | الطبيب يؤكد ويكمل الموعد ← فاتورة تلقائية + PDF، والحجز مغلق في أيام العيد (التقويم الهجري) |
| 3:00–3:45 | الأدمن: استيراد CSV (المعاينة والأخطاء ثم التأكيد)، الإلغاء الجماعي، سجل العمليات (MongoDB) |
| 3:45–4:15 | لوحة التحكم + البحث والفلترة والترتيب + الموبايل + الوضع الليلي واللغة |
| 4:15–6:30 | **الكود (أهم جزء):** app.module (الـ pipeline)، Guards والأدوار، Middleware، DI مع interfaces (EmailSender)، TypeORM + Mongoose، Proxy في Next.js، Contexts، تشغيل `npm test` |
| 6:30–7:00 | الرفع على الكلاود والخاتمة |
