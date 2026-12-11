import { useEffect } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearLogin, lastActivity, sessionExpired, touchActivity } from "@/hooks/use-session";

/** 最後の画面遷移から30分でセッションを終了する */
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
      // 再設定メールのリンクで開いた直後は、新しいパスワードを設定できるようログイン状態を保つ
      if (window.location.pathname.startsWith("/reset-password")) return;
      const { data: s } = await supabase.auth.getSession();
      if (!s.session || !sessionExpired()) return;
      const wasActive = lastActivity() > 0;
      await qc.cancelQueries(); qc.clear(); clearLogin();
      await supabase.auth.signOut();
      if (!wasActive) return; // メールのリンクから開いた直後など。ログイン画面でログインし直してもらう
      const path = window.location.pathname;
      if (path.startsWith("/admin")) navigate({ to: "/admin/login", search: { expired: true }, replace: true });
      else if (path.startsWith("/mypage")) navigate({ to: "/login", search: { expired: true }, replace: true });
      else toast.info("30分間操作がなかったため、ログアウトしました。");
    };
    void check();
    const t = setInterval(check, 10000);
    const off = router.subscribe("onResolved", () => touchActivity());
    return () => { clearInterval(t); off(); data.subscription.unsubscribe(); };
  }, [router, qc, navigate]);
  return null;
}

export async function signOutAll(qc: ReturnType<typeof useQueryClient>) {
  await qc.cancelQueries(); qc.clear(); clearLogin();
  await supabase.auth.signOut();
}
