import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { AuthorizationError, requireAdmin } from "@/modules/auth/require-admin";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  let session;

  try {
    session = await requireAdmin(await headers());
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect("/login");
    }
    throw error;
  }

  return <AppShell administratorName={session.user.name}>{children}</AppShell>;
}
