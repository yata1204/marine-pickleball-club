import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const SESSION_LIMIT_MS = 5 * 60 * 1000;
const KEY = "pickle_login_at";
export const markLogin = () => localStorage.setItem(KEY, String(Date.now()));
export const clearLogin = () => localStorage.removeItem(KEY);
export function sessionExpired() {
  const at = Number(localStorage.getItem(KEY) ?? 0);
  return !at || Date.now() - at > SESSION_LIMIT_MS;
}

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}
