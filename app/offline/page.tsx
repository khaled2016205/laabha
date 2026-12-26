import Link from "next/link";

export const metadata = { title: "غير متصل · Offline — العبها" };

export default function OfflinePage() {
  return (
    <main className="mx-auto grid min-h-[80vh] max-w-lg place-items-center px-4 text-center">
      <div className="card w-full p-8">
        <div className="mb-3 text-5xl">📡</div>
        <h1 className="mb-2 text-2xl font-black">لا يوجد اتصال</h1>
        <p className="mb-1 text-sm text-white/65">أنت غير متصل بالإنترنت — لكن اللعب على نفس الجهاز يعمل بدون إنترنت!</p>
        <p className="mb-5 text-xs text-white/45">You are offline — the one-device mode still works without internet.</p>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/local" className="btn-gold">📱 لعب على نفس الجهاز</Link>
          <Link href="/" className="btn-ghost">🏠 الرئيسية</Link>
        </div>
      </div>
    </main>
  );
}
