import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/forgot-password")({
  head: () => Meta("パスワードをお忘れの場合", "パスワード再設定用のメールを送信します。"),
  component: Forgot,
});

function Forgot() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHeader eyebrow="Password" title="パスワードをお忘れの場合" />
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        {sent ? <p className="card-soft p-6 text-sm">登録されている場合、再設定用のメールを送信しました。メール内のリンクから新しいパスワードを設定してください。</p> : (
          <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            await supabase.auth.resetPasswordForEmail(String(f.get("email")), { redirectTo: `${window.location.origin}/reset-password` });
            setSent(true);
          }}>
            <Field label="登録メールアドレス"><input name="email" type="email" required className={inputCls} /></Field>
            <Button type="submit" className="w-full rounded-full">再設定メールを送る</Button>
          </form>)}
        <BackButton />
      </div>
    </>
  );
}
