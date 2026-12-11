import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sessionExpired } from "@/hooks/use-session";

/** 受講者専用。運営者アカウントは運営用画面へ回す */
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || sessionExpired()) throw redirect({ to: "/login" });
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    if (isAdmin) throw redirect({ to: "/admin" });
  },
  component: () => <Outlet />,
});
