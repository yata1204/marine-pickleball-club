import type { SupabaseClient } from "@supabase/supabase-js";

export type RecoveryState = "checking" | "ready" | "invalid" | "unconfirmed" | "failed";

/** Let the SDK consume the link exactly once; never race it with setSession. */
export function checkPasswordRecovery(
  auth: Pick<SupabaseClient["auth"], "initialize" | "getSession" | "onAuthStateChange">,
  url: URL,
  update: (state: RecoveryState) => void,
) {
  const hash = new URLSearchParams(url.hash.slice(1));
  const param = (key: string) => hash.get(key) ?? url.searchParams.get(key);
  const explicitError = param("error_code") || param("error") || param("error_description");
  let alive = true;
  let ready = false;
  const finish = (state: RecoveryState) => {
    if (!alive || (ready && state !== "ready")) return;
    if (state === "ready") ready = true;
    update(state);
  };
  const { data } = auth.onAuthStateChange((event, session) => {
    if (!explicitError && session && event === "PASSWORD_RECOVERY") finish("ready");
  });
  if (explicitError) {
    finish(param("error_code") === "otp_expired" ? "invalid" : "failed");
  } else {
    void (async () => {
      try {
        // initialize returns the actual link-processing error; getSession alone hides it.
        const initialized = await auth.initialize();
        if (!alive || ready) return;
        if (initialized.error) { finish("failed"); return; }
        const { data: sessionData, error } = await auth.getSession();
        if (error) { finish("failed"); return; }
        finish(sessionData.session ? "ready" : "unconfirmed");
      } catch {
        finish("failed");
      }
    })();
  }
  return () => { alive = false; data.subscription.unsubscribe(); };
}