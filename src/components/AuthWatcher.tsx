import { useEffect } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { clearLogin, sessionExpired } from "@/hooks/use-session";

/** ログインから5分でセッションを終了する */
export function AuthWatcher() {
  const router = useRouter();
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") qc.invalidateQueries();
    });
    const check = async () => {
      const { data: s } = await supabase.auth.getSession();
      if (s.session && sessionExpired()) {
        await qc.cancelQueries(); qc.clear(); clearLogin();
        await supabase.auth.signOut();
        navigate({ to: "/login", search: { expired: true }, replace: true });
      }
    };
    void check();
    const t = setInterval(check, 10000);
    return () => { clearInterval(t); data.subscription.unsubscribe(); };
  }, [router, qc, navigate]);
  return null;
}

export async function signOutAll(qc: ReturnType<typeof useQueryClient>) {
  await qc.cancelQueries(); qc.clear(); clearLogin();
  await supabase.auth.signOut();
}
