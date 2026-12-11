import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { adminOverview } from "@/lib/admin.functions";
import { formatDate, hm, todayJst } from "@/lib/rules";
import { NotAdmin } from "@/components/AdminLayout";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/_guard/")({
  head: () => Meta("管理ダッシュボード", "レッスンと予約状況を管理します。"),
  component: Dashboard,
});

function Dashboard() {
  const fn = useServerFn(adminOverview);
  const q = useQuery({ queryKey: ["admin-overview"], queryFn: () => fn(), retry: false });
  if (q.isError) return <NotAdmin />;
  const lessons = q.data ?? [];
  const today = todayJst();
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
      </div>
    </>
  );
}
