import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sessionExpired } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || sessionExpired()) throw redirect({ to: "/login" });
  },
  component: () => <Outlet />,
});
