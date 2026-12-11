import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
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
  const navigate = useNavigate(); const [error, setError] = useState("");
  return (
    <>
      <PageHeader eyebrow="Password" title="新しいパスワードの設定" />
      <form className="card-soft mx-auto my-8 max-w-md space-y-4 p-6" onSubmit={async (e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        const { error } = await supabase.auth.updateUser({ password: String(f.get("pw")) });
        if (error) { setError("設定できませんでした。リンクの有効期限が切れている可能性があります。"); return; }
        markLogin(); navigate({ to: "/mypage" });
      }}>
        <Field label="新しいパスワード（6文字以上）"><input name="pw" type="password" minLength={6} required className={inputCls} /></Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full rounded-full">設定する</Button>
      </form>
    </>
  );
}
