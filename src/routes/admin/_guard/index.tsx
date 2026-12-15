import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { z } from "zod";
import { adminOverview } from "@/lib/admin.functions";
import { formatDate, hm, paginate, splitAdminLessons, todayJst } from "@/lib/rules";
import { NotAdmin } from "@/components/AdminLayout";
import { Pager } from "@/components/ListControls";
import { PageHeader, LevelBadge, Meta, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/_guard/")({
  // pc / uc / oc：公開中・非公開・過去開催それぞれのコーチ絞り込み。page：過去開催のページ
  validateSearch: z.object({ pc: z.string().default("").catch(""), uc: z.string().default("").catch(""), oc: z.string().default("").catch(""), page: z.number().int().default(1).catch(1) }),
  search: { middlewares: [stripSearchParams({ pc: "", uc: "", oc: "", page: 1 })] },
  head: () => Meta("管理ダッシュボード", "レッスンと予約状況を管理します。"),
  component: Dashboard,
});

type Row = Awaited<ReturnType<typeof adminOverview>>[number];

function Dashboard() {
  const fn = useServerFn(adminOverview);
  const q = useQuery({ queryKey: ["admin-overview"], queryFn: () => fn(), retry: false });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = (patch: Partial<typeof search>) => navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false });
  if (q.isError) return <NotAdmin />;
  const lessons = q.data ?? [];
  const today = todayJst();
  const { published, unpublished, past } = splitAdminLessons(lessons, today);
  const stats = [["開催予定レッスン", published.length], ["有効な予約", published.reduce((a, l) => a + l.booked, 0)], ["満席レッスン", published.filter((l) => l.booked >= l.capacity).length]] as const;
  return (
    <>
      <PageHeader eyebrow="Admin" title="管理ダッシュボード" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">{stats.map(([k, v]) => <div key={k} className="card-soft p-5"><p className="text-sm text-muted-foreground">{k}</p><p className="mt-1 font-display text-3xl font-semibold">{v}</p></div>)}</div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="font-display text-xl font-semibold">レッスン</h2>
          <Button asChild className="rounded-full"><Link to="/admin/lessons/new"><Plus className="size-4" />新規登録</Link></Button></div>
        {q.isLoading ? <p className="card-soft p-4 text-sm text-muted-foreground">読み込み中…</p> : (
          <>
            <LessonSection title="公開中のレッスン" rows={published} coach={search.pc} onCoach={(c) => set({ pc: c })} />
            <LessonSection title="非公開のレッスン" rows={unpublished} coach={search.uc} onCoach={(c) => set({ uc: c })} />
            <LessonSection title="過去開催レッスン" rows={past} coach={search.oc} onCoach={(c) => set({ oc: c, page: 1 })} page={search.page} onPage={(p) => set({ page: p })} />
          </>
        )}
      </div>
    </>
  );
}

function LessonSection({ title, rows, coach, onCoach, page, onPage }: { title: string; rows: Row[]; coach: string; onCoach: (c: string) => void; page?: number; onPage?: (p: number) => void }) {
  const coaches = [...new Set(rows.map((l) => l.coach).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
  const selected = coaches.includes(coach) ? coach : "";
  const filtered = selected ? rows.filter((l) => l.coach === selected) : rows;
  const pg = onPage ? paginate(filtered, page ?? 1) : null;
  const shown = pg ? pg.items : filtered;
  return (
    <section className="space-y-3" aria-label={title}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h3 className="border-l-4 border-primary pl-3 font-display text-lg font-semibold">{title}<span className="ml-2 text-sm font-normal text-muted-foreground">{filtered.length}件</span></h3>
        <select aria-label={`${title}のコーチで絞り込み`} value={selected} onChange={(e) => onCoach(e.target.value)} className={`${inputCls} w-auto min-w-36`}>
          <option value="">すべてのコーチ</option>
          {coaches.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="card-soft divide-y divide-border">
        {shown.length === 0 && <p className="p-4 text-sm text-muted-foreground">該当するレッスンはありません。</p>}
        {shown.map((l) => (
          <div key={l.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0"><div className="flex items-center gap-2"><LevelBadge level={l.level} />
              {!l.is_published && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">非公開</span>}
              <span className="truncate font-medium">{l.title}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.coach}・{l.booked}/{l.capacity}名・空き通知登録{l.watchers}名</p></div>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline" className="rounded-full"><Link to="/admin/lessons/$lessonId/reservations" params={{ lessonId: l.id }}>予約者</Link></Button>
              <Button asChild size="sm" variant="secondary" className="rounded-full"><Link to="/admin/lessons/$lessonId/edit" params={{ lessonId: l.id }}>編集</Link></Button>
            </div>
          </div>))}
      </div>
      {pg && onPage && <Pager page={pg.page} pages={pg.pages} onChange={onPage} />}
    </section>
  );
}
