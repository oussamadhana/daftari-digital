import type { Metadata } from "next";
import { RoleShell } from "@/components/RoleShell";

export const metadata: Metadata = { title: "واجهة المؤسسة — دفتري الرقمي" };

export default function InstitutionLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell expectedRole="institution">{children}</RoleShell>;
}
