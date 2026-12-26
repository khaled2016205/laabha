"use client";
// PWA glue: registers the service worker, shows an "install app" bar when the browser allows it,
// and handles the header install chip (event: laabha:install). iOS Safari gets a how-to sheet.
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "./LocaleProvider";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function Pwa() {
  const { locale } = useLocale();
  const ar = locale === "ar";
  const [promptEvt, setPromptEvt] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showIos, setShowIos] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    if ("serviceWorker" in navigator) {
      const reg = () => navigator.serviceWorker.register("/sw.js").catch(() => { });
      if (document.readyState === "complete") reg(); else window.addEventListener("load", reg, { once: true });
    }
    const onBip = (e: Event) => { e.preventDefault(); setPromptEvt(e as BIPEvent); };
    const onInstalled = () => { setInstalled(true); setPromptEvt(null); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => { window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  const doInstall = useCallback(async () => {
    if (promptEvt) {
      await promptEvt.prompt();
      const c = await promptEvt.userChoice.catch(() => ({ outcome: "dismissed" }));
      if (c.outcome === "accepted") setInstalled(true);
      setPromptEvt(null);
      return;
    }
    setShowIos(true); // no prompt available → show instructions (iOS / desktop Safari / Firefox)
  }, [promptEvt]);

  // header chip asks for install
  useEffect(() => {
    const onAsk = () => { void doInstall(); };
    window.addEventListener("laabha:install", onAsk);
    return () => window.removeEventListener("laabha:install", onAsk);
  }, [doInstall]);

  if (installed) return null;

  const canPrompt = !!promptEvt;
  const barVisible = !hidden && (canPrompt || isIos);

  return (
    <>
      {barVisible && (
        <div className="fixed bottom-3 inset-x-3 z-40 mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl border border-gold/40 bg-bg/90 px-3 py-2 shadow-card backdrop-blur-xl">
          <span className="text-xs font-extrabold text-white/85">{ar ? "📲 ثبّت «العبها» كتطبيق" : "📲 Install LAABHA as an app"}</span>
          <span className="flex items-center gap-1.5">
            <button type="button" onClick={() => void doInstall()} className="btn-gold !min-h-0 !px-3 !py-1.5 !text-xs">{ar ? "تثبيت" : "Install"}</button>
            <button type="button" onClick={() => setHidden(true)} className="chip !px-2 !py-1 text-xs" aria-label="Close">✕</button>
          </span>
        </div>
      )}

      {showIos && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setShowIos(false)}>
          <div className="card w-full max-w-sm p-5 animate-pop text-sm leading-relaxed" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-2 text-lg font-black">{ar ? "تثبيت التطبيق على الجوال" : "Install the app on your phone"}</h3>
            {isIos ? (
              <ol className="space-y-2 text-white/85">
                <li>1. {ar ? "اضغط زر المشاركة" : "Tap Share"} <span className="chip mx-1">⤴︎</span> {ar ? "في Safari" : "in Safari"}</li>
                <li>2. {ar ? "اختر «إضافة إلى الشاشة الرئيسية»" : "Choose «Add to Home Screen»"}</li>
                <li>3. {ar ? "اضغط «إضافة» — ستظهر أيقونة التطبيق." : "Tap «Add» — the app icon appears."}</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-white/85">
                <li>1. {ar ? "من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»." : "In the browser menu choose «Install app» or «Add to Home screen»."}</li>
                <li>2. {ar ? "أو افتح الموقع في Chrome على أندرويد — ستظهر رسالة تثبيت تلقائية." : "Or open it in Chrome on Android — an install prompt appears automatically."}</li>
              </ol>
            )}
            <button type="button" className="btn-gold mt-4 w-full" onClick={() => setShowIos(false)}>{ar ? "تم" : "OK"}</button>
          </div>
        </div>
      )}
    </>
  );
}
