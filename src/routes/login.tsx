import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { markLogin } from "@/hooks/use-session";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ expired: z.boolean().optional() }),
  head: () => Meta("ログイン", "メールアドレスとパスワードでログインします。"),
  component: Login,
});

export async function afterLogin(navigate: ReturnType<typeof useNavigate>) {
  markLogin();
  const { data: u } = await supabase.auth.getUser(); const uid = u.user?.id ?? "";
  const { data: p } = await supabase.from("profiles").select("must_set_password").eq("id", uid).maybeSingle();
  if (p?.must_set_password) return navigate({ to: "/set-password" });
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: uid, _role: "admin" });
  navigate({ to: isAdmin ? "/admin" : "/mypage" });
}

function Login() {
  const { expired } = Route.useSearch();
  const navigate = useNavigate();
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader eyebrow="Login" title="ログイン" />
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        {expired && <p className="rounded-xl bg-secondary p-3 text-sm">ログインから5分が経過したため、ログアウトしました。</p>}
        <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
          e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setError("");
          const { error } = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
          if (error) { setBusy(false); setError("メールアドレスまたはパスワードが正しくありません"); return; }
          await afterLogin(navigate);
        }}>
          <Field label="ID（メールアドレス）"><input name="email" type="email" required autoComplete="email" className={inputCls} /></Field>
          <Field label="パスワード"><input name="password" type="password" required autoComplete="current-password" className={inputCls} /></Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="w-full rounded-full">ログイン</Button>
          <div className="flex justify-between text-sm">
            <Link to="/signup" className="text-primary underline">新規登録</Link>
            <Link to="/forgot-password" className="text-primary underline">パスワードをお忘れの場合</Link>
          </div>
        </form>
      </div>
    </>
  );
}
