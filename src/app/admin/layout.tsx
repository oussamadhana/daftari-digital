import type { Metadata } from "next";
import { RoleShell } from "@/components/RoleShell";

export const metadata: Metadata = { title: "لوحة مدير المنصة — دفتري الرقمي" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell expectedRole="admin">{children}</RoleShell>;
}
