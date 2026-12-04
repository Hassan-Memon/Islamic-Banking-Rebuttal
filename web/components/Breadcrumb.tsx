import Link from "next/link";

export function Breadcrumb({ items, label }: { items: { href?: string; label: string }[]; label: string }) {
  return (
    <nav aria-label={label} className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 leading-9">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true" className="inline-block ltr:rotate-180">‹</span>}
            {item.href ? <Link href={item.href} className="hover:text-accent">{item.label}</Link> : <span aria-current="page" className="text-ink-soft">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
