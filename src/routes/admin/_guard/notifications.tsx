import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import { z } from "zod";
import { adminNotifications } from "@/lib/admin.functions";
import { PageHeader, Meta, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { NotAdmin } from "@/components/AdminLayout";

export const Route = createFileRoute("/admin/_guard/notifications")({
  // q：宛先メールアドレスまたは通知IDの検索文字
  validateSearch: z.object({ q: z.string().default("").catch("") }),
  search: { middlewares: [stripSearchParams({ q: "" })] },
  head: () => Meta("通知の記録", "送信予定の通知メールの記録です。"),
  component: Notes,
});

const KIND: Record<string, string> = { booking: "予約完了", cancel: "キャンセル完了", vacancy: "空き枠", apology: "お詫び" };

function Notes() {
  const fn = useServerFn(adminNotifications);
  const { q: term } = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = useQuery({ queryKey: ["admin-notifications", term], queryFn: () => fn({ data: { q: term } }), retry: false });
  if (q.isError) return <NotAdmin />;
  return (
    <>
      <PageHeader eyebrow="Admin" title="通知の記録">メール送信の準備ができるまで、送る予定の通知をここに記録しています（新しい順に最大100件）。</PageHeader>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
        <form key={term} role="search" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex" onSubmit={(e) => {
          e.preventDefault(); const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          navigate({ to: ".", search: { q: v }, replace: true });
        }}>
          <input name="q" type="search" defaultValue={term} maxLength={100} aria-label="宛先メールアドレスまたは通知IDで検索" placeholder="宛先メールアドレスまたは通知IDで検索" className={`${inputCls} min-w-0 sm:flex-1`} />
          <Button type="submit" className="shrink-0 rounded-full"><Search className="size-4" />検索</Button>
          {term && <Button type="button" variant="outline" className="col-span-2 shrink-0 rounded-full" onClick={() => navigate({ to: ".", search: { q: "" }, replace: true })}>クリア</Button>}
        </form>
        {q.isLoading && <p className="card-soft p-6 text-sm text-muted-foreground">読み込み中…</p>}
        {q.data?.length === 0 && <p className="card-soft p-6 text-sm text-muted-foreground">{term ? "該当する記録はありません。" : "記録はまだありません。"}</p>}
        {q.data?.map((n) => (
          <div key={n.id} className="card-soft p-5 text-sm">
            <p className="text-xs text-primary">{KIND[n.kind] ?? n.kind}・{new Date(n.created_at).toLocaleString("ja-JP")}・宛先 {n.to_email}</p>
            <p className="mt-1 font-medium">{n.subject}</p>
            <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{n.body}</p>
          </div>))}
        <Button asChild variant="outline" className="rounded-full"><Link to="/admin">ダッシュボードへ戻る</Link></Button>
      </div>
    </>
  );
}
