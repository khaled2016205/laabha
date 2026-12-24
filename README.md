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

## النشر على Vercel

المشروع جاهز للنشر كواجهة Next.js على Vercel، بينما Socket.IO وقاعدة SQLite يحتاجان خادماً دائماً (VPS/Render/Railway) إذا أردت اللعب الجماعي الحقيقي.

1. أنشئ مشروع Vercel واربطه بمستودع GitHub `khaled2016205/laabha`.
2. استخدم أمر البناء الافتراضي `npm run build`.
3. أضف متغيرات البيئة المطلوبة فقط إن استخدمت خدمة خارجية في مرحلة لاحقة؛ لا تضع أي مفاتيح سرية داخل المستودع.
4. العنوان المتوقع: `https://laabha.vercel.app` أو النطاق المخصص الذي تربطه ببطاقة Vercel.

## ملفات إعداد البيئة

تم توفير `.env.example` بأسماء متغيرات نموذجية فقط. المشروع الحالي يعمل محلياً بقاعدة SQLite دون الحاجة إلى مفاتيح سرية.
