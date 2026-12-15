import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Meta, Field, SelectInput, inputCls } from "@/components/SiteLayout";
import { activationRedirect } from "@/components/LoginForm";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";
import { PASSWORD_ERROR, PASSWORD_HINT, PASSWORD_MIN, PASSWORD_REJECTED, isValidPassword } from "@/lib/rules";

export const Route = createFileRoute("/signup")({
  head: () => Meta("新規登録", "アカウントを作成します。"),
  component: Signup,
});

export const GENDERS = ["男性", "女性", "その他", "回答しない"];

function Signup() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [resent, setResent] = useState("");
  return (
    <>
      <PageHeader eyebrow="Sign up" title="新規登録" />
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        {!sent ? (
          <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget); const em = String(f.get("email")).trim(); const pw = String(f.get("pw"));
            if (!isValidPassword(pw)) { setError(PASSWORD_ERROR); return; }
            if (pw !== String(f.get("pw2"))) { setError("パスワードが一致しません"); return; }
            setBusy(true); setError("");
            const { data, error } = await supabase.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: activationRedirect(),
              data: { full_name: String(f.get("name")), birth_month: String(f.get("birth")), gender: String(f.get("gender")), phone: String(f.get("phone")) } } });
            // メール内リンクで有効化するまではログインさせない
            if (data.session) await supabase.auth.signOut();
            setBusy(false);
            if (error) { setError(error.code === "over_email_send_rate_limit" ? "メール送信の上限に達しました。しばらくしてからお試しください。" : error.code === "weak_password" ? PASSWORD_REJECTED : "登録できませんでした。入力内容をご確認のうえ、時間をおいてお試しください。"); return; }
            setEmail(em); setSent(true);
          }}>
            <Field label="氏名"><input name="name" required maxLength={100} autoComplete="name" className={inputCls} /></Field>
            <Field label="生年月"><input name="birth" type="month" required className={inputCls} /></Field>
            <Field label="性別"><SelectInput name="gender" required>{GENDERS.map((g) => <option key={g}>{g}</option>)}</SelectInput></Field>
            <Field label="電話番号"><input name="phone" type="tel" required pattern="[0-9+\-() ]{8,20}" autoComplete="tel" className={inputCls} /></Field>
            <Field label="メールアドレス"><input name="email" type="email" required autoComplete="email" className={inputCls} /></Field>
            <PasswordInput label={`パスワード（${PASSWORD_HINT}）`} name="pw" minLength={PASSWORD_MIN} maxLength={72} required autoComplete="new-password" className={inputCls} />
            <PasswordInput label="パスワード（確認）" name="pw2" minLength={PASSWORD_MIN} maxLength={72} required autoComplete="new-password" className={inputCls} />
            <p className="text-xs text-muted-foreground">登録後、入力したメールアドレス宛に有効化用のメールをお送りします。メール内のリンクを開くとログインできるようになります。</p>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full rounded-full">登録して有効化メールを送る</Button>
          </form>
        ) : (
          <div className="card-soft space-y-4 p-6 text-sm">
            <h2 className="font-display text-lg font-semibold">メールをご確認ください</h2>
            <p>{email} 宛に有効化用のメールを送信しました。メール内のリンクを開くと登録完了です。有効化が済むまではログインできません。</p>
            <p className="text-muted-foreground">メールが届かない場合は、迷惑メールフォルダとメールアドレスの入力間違いをご確認ください。</p>
            <Button type="button" variant="outline" className="rounded-full" onClick={async () => {
              const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: activationRedirect() } });
              setResent(error ? "再送できませんでした。時間をおいてお試しください。" : "有効化メールを再送しました。");
            }}>メールを再送する</Button>
            {resent && <p>{resent}</p>}
            <p><Link to="/login" className="text-primary underline">ログイン画面へ</Link></p>
          </div>
        )}
        <BackButton />
      </div>
    </>
  );
}
