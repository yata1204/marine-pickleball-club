import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminNotifications } from "@/lib/admin.functions";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { NotAdmin } from "@/components/AdminLayout";

export const Route = createFileRoute("/admin/_guard/notifications")({
  head: () => Meta("通知の記録", "送信予定の通知メールの記録です。"),
  component: Notes,
});

const KIND: Record<string, string> = { booking: "予約完了", cancel: "キャンセル完了", vacancy: "空き枠", apology: "お詫び" };

function Notes() {
  const fn = useServerFn(adminNotifications);
  const q = useQuery({ queryKey: ["admin-notifications"], queryFn: () => fn(), retry: false });
  if (q.isError) return <NotAdmin />;
  return (
    <>
      <PageHeader eyebrow="Admin" title="通知の記録">メール送信の準備ができるまで、送る予定の通知をここに記録しています（最新100件）。</PageHeader>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
        {q.data?.length === 0 && <p className="card-soft p-6 text-sm text-muted-foreground">記録はまだありません。</p>}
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
