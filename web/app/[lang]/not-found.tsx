import Link from "next/link";

/** Rendered for notFound() inside a language segment. Unknown URLs outside it get public/404.html. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold text-accent">صفحہ نہیں ملا</h1>
      <p className="mt-4 text-ink-soft">یہ صفحہ موجود نہیں یا منتقل ہو چکا ہے۔</p>
      <p className="mt-2 font-latin text-ink-soft" lang="en" dir="ltr">Page not found · الصفحة غير موجودة</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/ur/" className="rounded-lg bg-accent px-5 leading-10 text-paper">صفحۂ اول</Link>
        <Link href="/en/" lang="en" className="rounded-lg border border-accent px-5 leading-10 text-accent font-latin">Home</Link>
        <Link href="/ar/" lang="ar" className="rounded-lg border border-accent px-5 leading-10 text-accent">الرئيسية</Link>
      </div>
    </div>
  );
}
