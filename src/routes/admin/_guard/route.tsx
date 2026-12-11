import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sessionExpired } from "@/hooks/use-session";

/** 運営者アカウントでログインしていなければ、運営用ログイン画面を表示する */
export const Route = createFileRoute("/admin/_guard")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || sessionExpired()) throw redirect({ to: "/admin/login" });
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    if (!isAdmin) throw redirect({ to: "/admin/login" });
  },
  component: () => <Outlet />,
});
