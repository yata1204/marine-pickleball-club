import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { z } from "zod";
import { adminOverview } from "@/lib/admin.functions";
import { bookingTotals, formatDate, hm, paginate, splitAdminLessons, todayJst } from "@/lib/rules";
import { NotAdmin } from "@/components/AdminLayout";
import { FilterChips, Pager } from "@/components/ListControls";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";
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
  const totals = bookingTotals(published);
  const stat = (k: string, v: number) => <div className="card-soft p-5"><p className="text-sm text-muted-foreground">{k}</p><p className="mt-1 font-display text-3xl font-semibold">{v}</p></div>;
  return (
    <>
      <PageHeader eyebrow="Admin" title="管理ダッシュボード" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {stat("開催予定レッスン", published.length)}
          <div className="card-soft p-5" data-testid="booking-totals">
            <p className="text-sm text-muted-foreground">予約状況（公開中のレッスン合計）</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="font-display text-3xl font-semibold">{totals.booked}</span><span className="text-sm text-muted-foreground">/ {totals.capacity}名</span>
              <span className="ml-auto font-display text-2xl font-semibold text-primary">{totals.rate === null ? "—" : `${totals.rate}%`}</span></p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true"><div className="h-full bg-primary" style={{ width: `${Math.min(100, totals.rate ?? 0)}%` }} /></div>
          </div>
          {stat("満席レッスン", published.filter((l) => l.booked >= l.capacity).length)}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="font-display text-xl font-semibold">レッスン</h2>
          <Button asChild className="rounded-full"><Link to="/admin/lessons/new"><Plus className="size-4" />新規登録</Link></Button></div>
        {q.isLoading ? <p className="card-soft p-4 text-sm text-muted-foreground">読み込み中…</p> : (
          <>
            <LessonSection title="公開中のレッスン" counts rows={published} coach={search.pc} onCoach={(c) => set({ pc: c })} />
            <LessonSection title="非公開のレッスン" rows={unpublished} coach={search.uc} onCoach={(c) => set({ uc: c })} />
            <LessonSection title="過去開催レッスン" heading="h2" editable={false} rows={past} coach={search.oc} onCoach={(c) => set({ oc: c, page: 1 })} page={search.page} onPage={(p) => set({ page: p })} />
          </>
        )}
      </div>
    </>
  );
}

function LessonSection({ title, heading: Heading = "h3", counts = false, editable = true, rows, coach, onCoach, page, onPage }: { title: string; heading?: "h2" | "h3"; counts?: boolean; editable?: boolean; rows: Row[]; coach: string; onCoach: (c: string) => void; page?: number; onPage?: (p: number) => void }) {
  const coaches = [...new Set(rows.map((l) => l.coach).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
  const selected = coaches.includes(coach) ? coach : "";
  const filtered = selected ? rows.filter((l) => l.coach === selected) : rows;
  const pg = onPage ? paginate(filtered, page ?? 1) : null;
  const shown = pg ? pg.items : filtered;
  return (
    <section className="space-y-3" aria-label={title}>
      <Heading className={Heading === "h2" ? "pt-4 font-display text-xl font-semibold" : "border-l-4 border-primary pl-3 font-display text-lg font-semibold"}>{title}<span className="ml-2 text-sm font-normal text-muted-foreground">{filtered.length}件</span></Heading>
      <FilterChips label={`${title}のコーチで絞り込み`} options={[["", "すべて"], ...coaches.map((c) => [c, c] as const)]} value={selected} onChange={onCoach} />
      <div className="card-soft divide-y divide-border">
        {shown.length === 0 && <p className="p-4 text-sm text-muted-foreground">該当するレッスンはありません。</p>}
        {shown.map((l) => (
          <div key={l.id} className={counts ? "grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center lg:gap-5" : "grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"}>
            <div className="min-w-0"><div className="flex items-center gap-2"><LevelBadge level={l.level} />
              {!l.is_published && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">非公開</span>}
              <span className="truncate font-medium">{l.title}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.coach}{!counts && `・${l.booked}/${l.capacity}名・空き通知登録${l.watchers}名`}</p></div>
            {counts && <Counts booked={l.booked} capacity={l.capacity} watchers={l.watchers} />}
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline" className="rounded-full"><Link to="/admin/lessons/$lessonId/reservations" params={{ lessonId: l.id }}>予約者</Link></Button>
              {editable && <Button asChild size="sm" variant="secondary" className="rounded-full"><Link to="/admin/lessons/$lessonId/edit" params={{ lessonId: l.id }}>編集</Link></Button>}
            </div>
          </div>))}
      </div>
      {pg && onPage && <Pager page={pg.page} pages={pg.pages} onChange={onPage} />}
    </section>
  );
}

/** 運営が最も見たい2つの数字：現在の予約人数と、空き枠通知の登録人数 */
function Counts({ booked, capacity, watchers }: { booked: number; capacity: number; watchers: number }) {
  const full = booked >= capacity;
  return (
    <dl className="grid grid-cols-2 gap-2 lg:w-72">
      <div className="rounded-xl bg-muted/60 px-3 py-2">
        <dt className="text-xs text-muted-foreground">予約</dt>
        <dd className="flex items-baseline gap-1.5 whitespace-nowrap"><span className="font-display text-2xl font-semibold leading-tight">{booked}</span><span className="text-sm text-muted-foreground">/ {capacity}名</span>
          {full && <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground">満席</span>}</dd>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true"><div className={full ? "h-full bg-destructive" : "h-full bg-primary"} style={{ width: `${capacity > 0 ? Math.min(100, (booked / capacity) * 100) : 0}%` }} /></div>
      </div>
      <div className={watchers > 0 ? "rounded-xl bg-primary/15 px-3 py-2 ring-1 ring-primary/40" : "rounded-xl bg-muted/60 px-3 py-2"}>
        <dt className="text-xs text-muted-foreground">空き待ち</dt>
        <dd className="flex items-baseline gap-1 whitespace-nowrap"><span className={watchers > 0 ? "font-display text-2xl font-semibold leading-tight" : "font-display text-2xl font-semibold leading-tight text-muted-foreground"}>{watchers}</span><span className="text-sm text-muted-foreground">名</span></dd>
      </div>
    </dl>
  );
}
