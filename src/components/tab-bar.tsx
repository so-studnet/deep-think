"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "練習", icon: "▶" },
  { href: "/history", label: "履歴", icon: "☰" },
  { href: "/settings", label: "設定", icon: "⚙" },
] as const;

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="sticky bottom-0 border-t border-zinc-200 bg-[var(--background)] pb-[env(safe-area-inset-bottom)] dark:border-zinc-800">
      <ul className="mx-auto grid max-w-xl grid-cols-3">
        {TABS.map((t) => {
          const active = path === t.href;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center text-xs ${active ? "font-semibold text-indigo-600 dark:text-indigo-400" : ""}`}
              >
                <span aria-hidden className="text-base leading-5">{t.icon}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
