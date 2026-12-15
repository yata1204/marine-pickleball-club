import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { z } from "zod";
import { Bell, ChevronLeft, ChevronRight, Clock, Users, MapPin } from "lucide-react";
import { listPublicLessons } from "@/lib/public.functions";
import { filterLessons, formatDate, hm, isDateStr, lessonPrice, shiftDate, todayJst, weekRange, yen } from "@/lib/rules";
import { useBookedLessons, useWatches } from "@/hooks/use-booked";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { FilterChips } from "@/components/ListControls";

const lessonsQuery = queryOptions({ queryKey: ["public-lessons"], queryFn: () => listPublicLessons() });
export const LIST_SEARCH_KEY = "mpc_list_search";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ view: z.string().default("all").catch("all"), date: z.string().default("").catch(""), coach: z.string().default("").catch("") }),
  search: { middlewares: [stripSearchParams({ view: "all", date: "", coach: "" })] },
  head: () => Meta("レッスン一覧", "開催予定のピックルボールレッスンを探して予約できます。"),
  loader: ({ context }) => context.queryClient.ensureQueryData(lessonsQuery),
  component: Index,
  errorComponent: () => <p className="p-10 text-center">読み込みに失敗しました。</p>,
  notFoundComponent: () => <p className="p-10 text-center">見つかりません。</p>,
});

const VIEWS = [["all", "すべて"], ["week", "週ごと"], ["day", "日ごと"]] as const;
const md = (d: string) => { const [, m, day] = d.split("-"); return `${Number(m)}月${Number(day)}日`; };

function Index() {
  const { data: all } = useSuspenseQuery(lessonsQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = todayJst();
  const mine = useBookedLessons();
  const watched = useWatches().map((w) => w.lesson_id);
  const view = search.view === "week" || search.view === "day" ? search.view : "all";
  const date = isDateStr(search.date) && search.date >= today ? search.date : today;
  const coaches = [...new Set(all.map((l) => l.coach).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
  const coach = coaches.includes(search.coach) ? search.coach : "";
  const lessons = filterLessons(all, { view, date, coach }, today);
  const week = weekRange(date);
  const set = (patch: Partial<typeof search>) => navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false });
  // レッスン詳細の「一覧へ戻る」で同じ絞り込みに戻れるよう覚えておく
  useEffect(() => { sessionStorage.setItem(LIST_SEARCH_KEY, JSON.stringify({ view, date: view === "all" ? "" : date, coach })); }, [view, date, coach]);

  const groups: { date: string; items: typeof lessons }[] = [];
  for (const l of lessons) {
    const last = groups[groups.length - 1];
    if (last && last.date === l.lesson_date) last.items.push(l); else groups.push({ date: l.lesson_date, items: [l] });
  }
  return (
    <>
      <PageHeader eyebrow="Lessons" title="レッスン一覧">緑に囲まれたコートで、あなたに合ったレッスンを見つけましょう。週・日・コーチで絞り込めます。</PageHeader>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="card-soft space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex shrink-0 rounded-full bg-secondary p-1 text-sm" role="group" aria-label="表示期間">
              {VIEWS.map(([v, label]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => set({ view: v, date: v === "all" ? "" : date })}
                  className={view === v ? "rounded-full bg-primary px-4 py-1.5 font-medium text-primary-foreground" : "rounded-full px-4 py-1.5 text-muted-foreground hover:text-foreground"}>{label}</button>
              ))}
            </div>
          {view === "week" && (
            <div className="flex shrink-0 items-center gap-1 text-sm sm:gap-2">
              <Button type="button" size="sm" variant="outline" className="gap-1 rounded-full px-2 sm:px-3" disabled={week.from <= today} onClick={() => set({ date: shiftDate(week.from, -7) < today ? today : shiftDate(week.from, -7) })}><ChevronLeft className="hidden size-4 sm:block" />前の週</Button>
              <span className="whitespace-nowrap font-medium">{md(week.from)}〜{md(week.to)}</span>
              <Button type="button" size="sm" variant="outline" className="gap-1 rounded-full px-2 sm:px-3" onClick={() => set({ date: shiftDate(week.from, 7) })}>次の週<ChevronRight className="hidden size-4 sm:block" /></Button>
            </div>
          )}
          {view === "day" && (
            <div className="flex shrink-0 items-center gap-1 text-sm sm:gap-2">
              <Button type="button" size="sm" variant="outline" className="gap-1 rounded-full px-2 sm:px-3" disabled={date <= today} onClick={() => set({ date: shiftDate(date, -1) })}><ChevronLeft className="hidden size-4 sm:block" />前の日</Button>
              <input type="date" aria-label="日付" value={date} min={today} onChange={(e) => { if (isDateStr(e.target.value)) set({ date: e.target.value }); }} className="h-8 w-[8.5rem] min-w-0 rounded-xl border border-input bg-background px-1.5 text-sm outline-hidden focus:ring-2 focus:ring-ring" />
              <Button type="button" size="sm" variant="outline" className="gap-1 rounded-full px-2 sm:px-3" onClick={() => set({ date: shiftDate(date, 1) })}>次の日<ChevronRight className="hidden size-4 sm:block" /></Button>
            </div>
          )}
          </div>
          <div className="space-y-2"><p className="text-sm font-medium">コーチ</p>
            <FilterChips label="コーチで絞り込み" options={[["", "すべて"], ...coaches.map((c) => [c, c] as const)]} value={coach} onChange={(c) => set({ coach: c })} />
          </div>
        </div>
        {groups.length === 0 && <p className="card-soft p-8 text-center text-muted-foreground">{all.length === 0 ? "現在予約できるレッスンはありません。" : "この条件に合うレッスンはありません。"}</p>}
        {groups.map((g) => (
          <section key={g.date} className="space-y-4">
            <h2 className="border-l-4 border-primary pl-3 font-display text-xl font-semibold sm:text-2xl">{formatDate(g.date)}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((l) => {
                const full = l.booked >= l.capacity;
                const reserved = mine.includes(l.id);
                return (
                  <Link key={l.id} to="/lessons/$lessonId" params={{ lessonId: l.id }} className={`card-soft group flex flex-col p-5 transition-transform hover:-translate-y-0.5 ${reserved ? "opacity-70 grayscale" : ""}`}>
                    <div className="flex items-center justify-between"><LevelBadge level={l.level} />
                      {reserved ? <span className="rounded-full bg-foreground px-2.5 py-0.5 text-xs font-medium text-background">予約済み</span> :
                        <span className={full ? "text-xs font-medium text-destructive" : "text-xs font-medium text-primary"}>{full ? "満席" : `残り${l.capacity - l.booked}枠`}</span>}</div>
                    {!reserved && watched.includes(l.id) && <p className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium"><Bell className="size-3.5 shrink-0" />空き枠通知 登録中</p>}
                    <h3 className="mt-3 font-display text-lg font-semibold group-hover:text-primary">{l.title}</h3>
                    <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                      <p className="flex items-center gap-2"><Clock className="size-4 shrink-0" />{hm(l.start_time)}〜{hm(l.end_time)}</p>
                      <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0" />{l.court}・{l.coach}</p>
                      <p className="flex items-center gap-2"><Users className="size-4 shrink-0" />定員{l.capacity}名・{yen(lessonPrice(l.start_time, l.end_time))}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
