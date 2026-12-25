# LAABHA · العبها

لعبة مسابقات جماعية ثنائية اللغة (عربية/إنجليزية) للفرق، مبنية بـ Next.js وReact وTypeScript وSocket.IO وSQLite.

## التشغيل المحلي

```bash
npm install
npm run db:seed
npm run dev
```

ثم افتح `http://localhost:3000`.

## الاختبارات

```bash
npm test
npm run typecheck
npm run build
```

## النشر

**مهم:** اللعب الجماعي يحتاج Socket.IO + SQLite داخل عملية واحدة دائمة التشغيل. النشر على Vercel (serverless) يعرض الواجهة فقط — محاولة إنشاء غرفة تعطي «تعذّر الاتصال بالخادم».

### الخيار الأفضل: Render (Docker + قرص دائم)

1. ادخل [render.com](https://render.com) → **New +** → **Blueprint** واختر مستودع GitHub `khaled2016205/laabha`.
2. Render يقرأ `render.yaml` ويبني `Dockerfile` تلقائياً ويربط قرصاً دائماً على `/app/data` (قاعدة SQLite).
3. الرابط الناتج مثل `https://laabha.onrender.com` جاهز للعب الحقيقي.

أي منصة تشغّل Docker (Railway / Fly.io / VPS) تكفي أيضاً:

```bash
docker build -t laabha .
docker run -p 3000:3000 -v laabha-data:/app/data laabha
```

الحاوية تشغّل `seed.mjs` (idempotent — يملأ بنك الأسئلة إن كانت القاعدة فارغة) ثم `node server.mjs prod`.

### Vercel (واجهة فقط)

`https://laabha.vercel.app` تعرض الصفحات لكن بدون Socket.IO. للإصلاح: إما ربط الدومين بنشر Render أعلاه، أو إضافة خدمة منفصلة للـ Socket.IO وربط |العميل بعنوانها.

## ملفات إعداد البيئة

تم توفير `.env.example` بأسماء متغيرات نموذجية فقط. المشروع يعمل محلياً بقاعدة SQLite دون الحاجة إلى مفاتيح سرية. متغير اختياري: `LAABHA_DB` لمسار ملف قاعدة البيانات (افتراضياً `data/laabha.db`).
