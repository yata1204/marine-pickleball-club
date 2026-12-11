import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { markLogin } from "@/hooks/use-session";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => Meta("パスワード再設定", "新しいパスワードを設定します。"),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  // メール内リンクの確認が済むまでは送信させない
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s && alive) setState("ready"); });
    void supabase.auth.getSession().then(({ data: d }) => { if (alive) setState((v) => (d.session ? "ready" : v === "ready" ? v : "invalid")); });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  return (
    <>
      <PageHeader eyebrow="Password" title="新しいパスワードの設定" />
      {state === "invalid" ? (
        <div className="card-soft mx-auto my-8 max-w-md space-y-4 p-6 text-sm">
          <p>このリンクは無効か、有効期限が切れています。お手数ですが、再設定メールをもう一度お送りください。</p>
          <p className="text-muted-foreground">メール内のリンクは一度だけ使えます。最後に届いたメールのリンクを、同じブラウザで開いてください。</p>
          <Button asChild className="w-full rounded-full"><Link to="/forgot-password">再設定メールを送り直す</Link></Button>
        </div>
      ) : (
        <form className="card-soft mx-auto my-8 max-w-md space-y-4 p-6" onSubmit={async (e) => {
          e.preventDefault(); const f = new FormData(e.currentTarget);
          setBusy(true); setError("");
          const { error } = await supabase.auth.updateUser({ password: String(f.get("pw")) });
          setBusy(false);
          if (error) {
            if (error.name === "AuthSessionMissingError") { setState("invalid"); return; }
            setError(error.code === "same_password" ? "現在と同じパスワードは設定できません。別のパスワードを入力してください。"
              : error.code === "weak_password" ? "このパスワードは設定できません。もう少し長く、推測されにくいものにしてください。"
              : "設定できませんでした。時間をおいてもう一度お試しください。");
            return;
          }
          markLogin(); navigate({ to: "/mypage" });
        }}>
          <Field label="新しいパスワード（6文字以上）"><input name="pw" type="password" minLength={6} maxLength={72} required autoComplete="new-password" className={inputCls} /></Field>
          {state === "checking" && <p className="text-sm text-muted-foreground">リンクを確認しています…</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={state !== "ready" || busy} className="w-full rounded-full">設定する</Button>
        </form>
      )}
    </>
  );
}
