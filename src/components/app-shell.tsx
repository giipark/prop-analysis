"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";

const navigation = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/imports/new", label: "Upload" },
  { href: "/imports", label: "Imports" },
  { href: "/accounts", label: "Accounts" },
  { href: "/records", label: "Records" },
];

export function AppShell({
  administratorName,
  children,
}: Readonly<{ administratorName: string; children: ReactNode }>) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <p className="eyebrow">PROP ANALYSIS</p>
          <p className="admin-product-name">Admin</p>
        </div>
        <nav aria-label="관리자 메뉴">
          {navigation.map((item) => (
            <Link href={item.href} key={item.href}>{item.label}</Link>
          ))}
        </nav>
        <div className="admin-profile">
          <span>{administratorName}</span>
          <button type="button" onClick={signOut}>로그아웃</button>
        </div>
      </aside>
      <main className="admin-content">{children}</main>
    </div>
  );
}
