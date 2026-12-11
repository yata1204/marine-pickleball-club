import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { markLogin } from "@/hooks/use-session";
import { setInitialPassword } from "@/lib/member.functions";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/set-password")({
  ssr: false,
  head: () => Meta("パスワード設定", "ログイン用のパスワードを設定します。"),
  component: SetPw,
});

function SetPw() {
  const navigate = useNavigate();
  const save = useServerFn(setInitialPassword);
  const [error, setError] = useState(""); const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => { if (data.session) { if (!localStorage.getItem("pickle_login_at")) markLogin(); setOk(true); } else setOk(false); }); }, []);
  if (ok === false) return <p className="p-10 text-center">ログイン後に設定できます。</p>;
  return (
    <>
      <PageHeader eyebrow="Password" title="パスワードの設定">次回からのログインに使うパスワードを設定してください。</PageHeader>
      <form className="card-soft mx-auto my-8 max-w-md space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget); const pw = String(f.get("pw"));
        if (pw !== f.get("pw2")) { setError("パスワードが一致しません"); return; }
        const r = await save({ data: { password: pw } }).catch(() => ({ ok: false as const, error: "設定できませんでした（6文字以上）" }));
        if (!r.ok) { setError(r.error); return; }
        navigate({ to: "/mypage" });
      }}>
        <Field label="新しいパスワード（6文字以上）"><input name="pw" type="password" minLength={6} required className={inputCls} /></Field>
        <Field label="確認のためもう一度"><input name="pw2" type="password" minLength={6} required className={inputCls} /></Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full rounded-full">設定する</Button>
      </form>
    </>
  );
}
