"use client";
// Compact "install app" chip for the header. Hidden when already installed (standalone).
import { useEffect, useState } from "react";

export function InstallButton({ label }: { label: string }) {
  const [show, setShow] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const check = () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      setInstalled(!!standalone);
      setShow(!standalone);
    };
    check();
    const onInstalled = () => { setInstalled(true); setShow(false); };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);
  if (installed || !show) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("laabha:install"))}
      className="chip hover:border-gold/60 hover:text-gold"
      aria-label={label}
      title={label}
    >
      📲 <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
