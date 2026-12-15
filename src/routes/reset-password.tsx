import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { markLogin } from "@/hooks/use-session";
import { checkPasswordRecovery, type RecoveryState } from "@/lib/password-recovery";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { PASSWORD_ERROR, PASSWORD_HINT, PASSWORD_MIN, PASSWORD_REJECTED, isValidPassword } from "@/lib/rules";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => Meta("パスワード再設定", "新しいパスワードを設定します。"),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  // メール内リンクの確認が済むまでは送信させない
  const [state, setState] = useState<RecoveryState>("checking");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    return checkPasswordRecovery(supabase.auth, new URL(window.location.href), setState);
  }, []);
  return (
    <>
      <PageHeader eyebrow="Password" title="新しいパスワードの設定" />
      {state === "checking" ? (
        <div className="card-soft mx-auto my-8 max-w-md p-6 text-sm" role="status">リンクを確認しています…</div>
      ) : state !== "ready" ? (
        <div className="card-soft mx-auto my-8 max-w-md space-y-4 p-6 text-sm">
          <p role="alert">{state === "invalid"
            ? "このリンクは有効期限が切れているか、すでに使用されています。再設定メールをもう一度お送りください。"
            : state === "failed"
              ? "リンクの認証処理に失敗しました。通信環境を確認してもう一度お試しいただくか、再設定メールを送り直してください。"
              : "パスワード再設定に必要な認証情報を確認できませんでした。再設定メール内のリンクから開き直してください。"}</p>
          <p className="text-muted-foreground">メール内のリンクは一度だけ使えます。最後に届いたメールのリンクを、同じブラウザで開いてください。</p>
          <Button asChild className="w-full rounded-full"><Link to="/forgot-password">再設定メールを送り直す</Link></Button>
        </div>
      ) : (
        <form className="card-soft mx-auto my-8 max-w-md space-y-4 p-6" onSubmit={async (e) => {
          e.preventDefault(); if (state !== "ready" || busy) return; const f = new FormData(e.currentTarget);
          const pw = String(f.get("pw"));
          if (!isValidPassword(pw)) { setError(PASSWORD_ERROR); return; }
          setBusy(true); setError("");
          const { error } = await supabase.auth.updateUser({ password: pw });
          setBusy(false);
          if (error) {
            if (error.name === "AuthSessionMissingError") { setState("unconfirmed"); return; }
            setError(error.code === "same_password" ? "現在と同じパスワードは設定できません。別のパスワードを入力してください。"
              : error.code === "weak_password" ? PASSWORD_REJECTED
              : "設定できませんでした。時間をおいてもう一度お試しください。");
            return;
          }
          markLogin(); navigate({ to: "/mypage" });
        }}>
          <Field label={`新しいパスワード（${PASSWORD_HINT}）`}><input name="pw" type="password" minLength={PASSWORD_MIN} maxLength={72} required autoComplete="new-password" className={inputCls} /></Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={state !== "ready" || busy} className="w-full rounded-full">設定する</Button>
        </form>
      )}
    </>
  );
}
