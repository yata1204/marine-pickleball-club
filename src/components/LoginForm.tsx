import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { markLogin } from "@/hooks/use-session";
import { Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

const BAD = "メールアドレスまたはパスワードが正しくありません";
export const activationRedirect = () => `${window.location.origin}/login?activated=true`;

/** 受講者用（新規登録・パスワード忘れの導線あり）と運営用（導線なし）で共通のログイン欄 */
export function LoginForm({ mode, onSuccess, children }: { mode: "member" | "admin"; onSuccess: () => void; children?: ReactNode }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(""); const [resent, setResent] = useState("");
  return (
    <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); const email = String(f.get("email")).trim();
      setBusy(true); setError(""); setUnconfirmed(""); setResent("");
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: String(f.get("password")) });
      if (error || !data.user) {
        setBusy(false);
        if (error?.code === "email_not_confirmed" && mode === "member") setUnconfirmed(email); else setError(BAD);
        return;
      }
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
      if (!!isAdmin !== (mode === "admin")) {
        await supabase.auth.signOut(); setBusy(false);
        setError(mode === "admin" ? BAD : "運営者アカウントは受講者用の画面ではご利用いただけません。");
        return;
      }
      markLogin(); setBusy(false); onSuccess();
    }}>
      {children}
      <Field label="ID（メールアドレス）"><input name="email" type="email" required autoComplete="email" className={inputCls} /></Field>
      <Field label="パスワード"><input name="password" type="password" required autoComplete="current-password" className={inputCls} /></Field>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {unconfirmed && (
        <div className="space-y-2 rounded-xl bg-secondary p-3 text-sm">
          <p>アカウントがまだ有効化されていません。登録時にお送りしたメール内のリンクを開いてください。</p>
          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={async () => {
            const { error } = await supabase.auth.resend({ type: "signup", email: unconfirmed, options: { emailRedirectTo: activationRedirect() } });
            setResent(error ? "再送できませんでした。時間をおいてお試しください。" : "有効化メールを再送しました。");
          }}>有効化メールを再送する</Button>
          {resent && <p>{resent}</p>}
        </div>
      )}
      <Button type="submit" disabled={busy} className="w-full rounded-full">ログイン</Button>
      {mode === "member" && (
        <div className="flex justify-between text-sm">
          <Link to="/signup" className="text-primary underline">新規登録</Link>
          <Link to="/forgot-password" className="text-primary underline">パスワードをお忘れの場合</Link>
        </div>
      )}
    </form>
  );
}
