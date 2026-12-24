import type { Metadata } from "next";
import { RoleShell } from "@/components/RoleShell";

export const metadata: Metadata = { title: "واجهة المواطن — دفتري الرقمي" };

export default function CitizenLayout({ children }: { children: React.ReactNode }) {
  return <RoleShell expectedRole="citizen">{children}</RoleShell>;
}
