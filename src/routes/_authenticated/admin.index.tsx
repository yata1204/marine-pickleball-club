import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { adminOverview } from "@/lib/admin.functions";
import { formatDate, hm } from "@/lib/rules";
import { signOutAll } from "@/components/AuthWatcher";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => Meta("管理ダッシュボード", "レッスンと予約状況を管理します。"),
  component: Dashboard,
});

export function NotAdmin() { return <p className="p-10 text-center">運営者アカウントでログインしてください。</p>; }

function Dashboard() {
  const fn = useServerFn(adminOverview);
  const q = useQuery({ queryKey: ["admin-overview"], queryFn: () => fn(), retry: false });
  const qc = useQueryClient(); const navigate = useNavigate();
  const logout = <Button variant="outline" className="rounded-full" onClick={async () => { await signOutAll(qc); navigate({ to: "/login", replace: true }); }}>ログアウト</Button>;
  if (q.isError) return <div className="space-y-4 p-10 text-center"><NotAdmin />{logout}</div>;
  const lessons = q.data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = lessons.filter((l) => l.lesson_date >= today && l.is_published);
  const stats = [["開催予定レッスン", upcoming.length], ["有効な予約", upcoming.reduce((a, l) => a + l.booked, 0)], ["満席レッスン", upcoming.filter((l) => l.booked >= l.capacity).length]] as const;
  return (
    <>
      <PageHeader eyebrow="Admin" title="管理ダッシュボード" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">{stats.map(([k, v]) => <div key={k} className="card-soft p-5"><p className="text-sm text-muted-foreground">{k}</p><p className="mt-1 font-display text-3xl font-semibold">{v}</p></div>)}</div>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-xl font-semibold">レッスン</h2>
          <div className="flex gap-2"><Button asChild variant="outline" className="rounded-full"><Link to="/admin/notifications">通知の記録</Link></Button>
          <Button asChild className="rounded-full"><Link to="/admin/lessons/new"><Plus className="size-4" />新規登録</Link></Button></div></div>
        <div className="card-soft divide-y divide-border">
          {q.isLoading && <p className="p-4 text-sm text-muted-foreground">読み込み中…</p>}
          {lessons.map((l) => (
            <div key={l.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0"><div className="flex items-center gap-2"><LevelBadge level={l.level} />
                {!l.is_published && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">非公開</span>}
                <span className="truncate font-medium">{l.title}</span></div>
                <p className="mt-1 text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.coach}・{l.booked}/{l.capacity}名・空き通知登録{l.watchers}名</p></div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline" className="rounded-full"><Link to="/admin/lessons/$lessonId/reservations" params={{ lessonId: l.id }}>予約者</Link></Button>
                <Button asChild size="sm" variant="secondary" className="rounded-full"><Link to="/admin/lessons/$lessonId/edit" params={{ lessonId: l.id }}>編集</Link></Button>
              </div>
            </div>))}
        </div>
        <div className="border-t border-border pt-6">{logout}</div>
      </div>
    </>
  );
}
