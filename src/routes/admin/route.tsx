import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminShell } from "@/components/AdminLayout";

export const Route = createFileRoute("/admin")({
  ssr: false,
  component: () => <AdminShell><Outlet /></AdminShell>,
});
