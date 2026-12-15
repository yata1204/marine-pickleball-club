import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { LoginForm } from "@/components/LoginForm";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ expired: z.boolean().optional().catch(undefined), activated: z.boolean().optional().catch(undefined), lesson: z.string().optional().catch(undefined) }),
  head: () => Meta("ログイン", "メールアドレスとパスワードでログインします。"),
  component: Login,
});

function Login() {
  const { expired, activated, lesson } = Route.useSearch();
  // 空き枠通知の登録から来た場合は、ログイン後に元のレッスンへ戻す（アプリ内のレッスンIDのみ受け付ける）
  const backTo = lesson && /^[0-9a-f-]{36}$/.test(lesson) ? lesson : "";
  const navigate = useNavigate();
  // 有効化リンクが期限切れなどの場合、Supabaseはエラーを#以降に付けて戻す
  const [linkError, setLinkError] = useState(false);
  useEffect(() => { setLinkError(window.location.hash.includes("error")); }, []);
  return (
    <>
      <PageHeader eyebrow="Login" title="ログイン" />
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        {expired && <p className="rounded-xl bg-secondary p-3 text-sm">30分間操作がなかったため、ログアウトしました。</p>}
        {linkError ? <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">リンクが無効か、有効期限が切れています。ログインを試すと、有効化メールを再送できます。</p>
          : activated && <p className="rounded-xl bg-secondary p-3 text-sm">アカウントが有効になりました。登録したメールアドレスとパスワードでログインしてください。</p>}
        <LoginForm mode="member" onSuccess={() => (backTo ? navigate({ to: "/lessons/$lessonId", params: { lessonId: backTo } }) : navigate({ to: "/mypage" }))} />
      </div>
    </>
  );
}
