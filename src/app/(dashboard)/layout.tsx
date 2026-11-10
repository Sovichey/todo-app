import type { ReactNode } from "react";
import DashboardClient from "@/components/dashboard/DashboardClient";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <DashboardClient />
      {children}
    </>
  );
}
