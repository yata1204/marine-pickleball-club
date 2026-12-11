import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { sessionExpired } from "@/hooks/use-session";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { LoginForm } from "@/components/LoginForm";

export const Route = createFileRoute("/admin/login")({
  validateSearch: z.object({ expired: z.boolean().optional().catch(undefined) }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || sessionExpired()) return;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    if (isAdmin) throw redirect({ to: "/admin" });
  },
  head: () => Meta("運営ログイン", "運営者専用のログイン画面です。"),
  component: AdminLogin,
});

function AdminLogin() {
  const { expired } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader eyebrow="Admin" title="運営ログイン">運営者アカウントでログインしてください。</PageHeader>
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        {expired && <p className="rounded-xl bg-secondary p-3 text-sm">30分間操作がなかったため、ログアウトしました。</p>}
        <LoginForm mode="admin" onSuccess={() => navigate({ to: "/admin" })} />
      </div>
    </>
  );
}
