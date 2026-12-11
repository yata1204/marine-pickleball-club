import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { afterLogin } from "./login";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/signup")({
  head: () => Meta("新規登録", "アカウントを作成します。"),
  component: Signup,
});

export const GENDERS = ["男性", "女性", "その他", "回答しない"];

function Signup() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader eyebrow="Sign up" title="新規登録" />
      <div className="mx-auto max-w-md px-4 py-8">
        {!sent ? (
          <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget); const em = String(f.get("email")); setBusy(true); setError("");
            const { error } = await supabase.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/set-password`,
              data: { full_name: f.get("name"), birth_month: f.get("birth"), gender: f.get("gender"), phone: f.get("phone") } } });
            setBusy(false);
            if (error) { setError("送信できませんでした。時間をおいてお試しください。"); return; }
            setEmail(em); setSent(true);
          }}>
            <Field label="氏名"><input name="name" required maxLength={100} className={inputCls} /></Field>
            <Field label="生年月"><input name="birth" type="month" required className={inputCls} /></Field>
            <Field label="性別"><select name="gender" required className={inputCls}>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="電話番号"><input name="phone" type="tel" required pattern="[0-9+\-() ]{8,20}" className={inputCls} /></Field>
            <Field label="メールアドレス"><input name="email" type="email" required className={inputCls} /></Field>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full rounded-full">確認コードを送信</Button>
          </form>
        ) : (
          <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError("");
            const { error } = await supabase.auth.verifyOtp({ email, token: String(f.get("code")).trim(), type: "email" });
            if (error) { setBusy(false); setError("コードが正しくないか、有効期限が切れています"); return; }
            await afterLogin(navigate);
          }}>
            <p className="text-sm">{email} 宛に確認メールを送信しました。メール内のコードを入力するか、メール内のリンクを開いてログインしてください。</p>
            <Field label="確認コード"><input name="code" required inputMode="numeric" className={inputCls} /></Field>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full rounded-full">ログイン</Button>
          </form>
        )}
      </div>
    </>
  );
}
