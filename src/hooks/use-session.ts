import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isSessionExpired } from "@/lib/rules";

/** 最後に画面を移動した時刻。ここから30分でログアウトする */
const KEY = "mpc_last_activity";
export const lastActivity = () => Number(localStorage.getItem(KEY) ?? 0);
export const markLogin = () => localStorage.setItem(KEY, String(Date.now()));
export const clearLogin = () => localStorage.removeItem(KEY);
export const sessionExpired = () => isSessionExpired(lastActivity(), Date.now());
/** 画面遷移のたびに呼ぶ。期限内のときだけ延長する */
export const touchActivity = () => { if (!sessionExpired()) markLogin(); };

/** member は受講者としてのログイン状態（運営者アカウントは受講者用画面では未ログイン扱い） */
export function useSession() {
  const [state, setState] = useState<{ session: Session | null; isAdmin: boolean; ready: boolean }>({ session: null, isAdmin: false, ready: false });
  useEffect(() => {
    let alive = true;
    const apply = async (s: Session | null) => {
      let isAdmin = false;
      if (s) { const { data } = await supabase.rpc("has_role", { _user_id: s.user.id, _role: "admin" }); isAdmin = !!data; }
      if (alive) setState({ session: s, isAdmin, ready: true });
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    // コールバック内で直接Supabaseを呼ぶと固まるため、次のタイミングに回す
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setTimeout(() => void apply(s), 0); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return { ...state, member: state.isAdmin ? null : state.session };
}
