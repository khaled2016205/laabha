"use client";
import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { Header, Logo, Modal } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function HomePage() {
  const { locale } = useLocale();
  const [how, setHow] = useState(false);
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 pb-20">
        <section className="pt-10 text-center sm:pt-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-extrabold text-gold">
            🎉 {t("brand.sub", locale)}
          </div>
          <h1 className="animate-float"><Logo size="lg" /></h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">{t("tagline", locale)}</p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <Link href="/create" className="btn-gold text-lg">✨ {t("home.create", locale)}</Link>
            <Link href="/join" className="btn-ghost text-lg">🔑 {t("home.join", locale)}</Link>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link href="/local" className="chip border-gold/60 text-gold hover:bg-gold/10">📱 {t("home.local", locale)}</Link>
            <button type="button" disabled className="chip cursor-not-allowed opacity-60">🌐 {t("home.public", locale)} · {t("home.public.soon", locale)}</button>
            <button type="button" onClick={() => setHow(true)} className="chip hover:border-gold/60 hover:text-gold">📖 {locale === "ar" ? "كيف تلعب؟" : "How to play?"}</button>
          </div>
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <Feature icon="👥" title={locale === "ar" ? "فريقان · 2–10 لاعبين" : "Two teams · 2–10 players"} body={locale === "ar" ? "غرفة خاصة برمز قصير ورابط دعوة — انضموا من أي جهاز." : "Private room with a short code and invite link — join from any device."} />
          <Feature icon="🗂️" title={locale === "ar" ? "40 تصنيفًا · 640 سؤالًا" : "40 categories · 640 questions"} body={locale === "ar" ? "اختر المجموعات بنفسك — 100 و200 و300 نقطة لكل سؤال." : "Choose your own topics — 100, 200 and 300 points per question."} />
          <Feature icon="⏱️" title={locale === "ar" ? "مؤقّت متزامن" : "Synced countdown"} body={locale === "ar" ? "الخادم هو المرجع: لا يمكن التلاعب بالنقاط أو الوقت." : "The server is the source of truth: no score or timer cheating."} />
        </section>
      </main>

      {how && (
        <Modal title={locale === "ar" ? "كيف تلعب؟" : "How to play?"} onClose={() => setHow(false)}>
          <ol className="space-y-3 text-sm leading-relaxed text-white/85">
            {["how.1", "how.2", "how.3", "how.4", "how.5"].map((k, i) => (
              <li key={k} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-xs font-black text-ink">{i + 1}</span><span>{t(k, locale)}</span></li>
            ))}
          </ol>
        </Modal>
      )}
    </>
  );
}

function Feature({ icon, title, body }: { icon: string; title: string; body: string }) {
  return (
    <div className="card p-5">
      <div className="mb-2 grid h-11 w-11 place-items-center rounded-2xl bg-gold/15 text-2xl">{icon}</div>
      <h3 className="mb-1 font-black">{title}</h3>
      <p className="text-sm leading-relaxed text-white/65">{body}</p>
    </div>
  );
}
