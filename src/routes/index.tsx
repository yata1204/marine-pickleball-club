import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Clock, Users, MapPin } from "lucide-react";
import { listPublicLessons } from "@/lib/public.functions";
import { formatDate, hm, lessonPrice, yen } from "@/lib/rules";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";

const lessonsQuery = queryOptions({ queryKey: ["public-lessons"], queryFn: () => listPublicLessons() });

export const Route = createFileRoute("/")({
  head: () => Meta("レッスン一覧", "開催予定のピックルボールレッスンを探して予約できます。"),
  loader: ({ context }) => context.queryClient.ensureQueryData(lessonsQuery),
  component: Index,
  errorComponent: () => <p className="p-10 text-center">読み込みに失敗しました。</p>,
  notFoundComponent: () => <p className="p-10 text-center">見つかりません。</p>,
});

function Index() {
  const { data: lessons } = useSuspenseQuery(lessonsQuery);
  const groups: { date: string; items: typeof lessons }[] = [];
  for (const l of lessons) {
    const last = groups[groups.length - 1];
    if (last && last.date === l.lesson_date) last.items.push(l); else groups.push({ date: l.lesson_date, items: [l] });
  }
  return (
    <>
      <PageHeader eyebrow="Lessons" title="レッスン一覧">緑に囲まれたコートで、あなたに合ったレッスンを見つけましょう。本日から1か月先までのレッスンを表示しています。</PageHeader>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        {groups.length === 0 && <p className="card-soft p-8 text-center text-muted-foreground">現在予約できるレッスンはありません。</p>}
        {groups.map((g) => (
          <section key={g.date} className="space-y-4">
            <h2 className="border-l-4 border-primary pl-3 font-display text-xl font-semibold sm:text-2xl">{formatDate(g.date)}</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((l) => {
                const full = l.booked >= l.capacity;
                return (
                  <Link key={l.id} to="/lessons/$lessonId" params={{ lessonId: l.id }} className="card-soft group flex flex-col p-5 transition-transform hover:-translate-y-0.5">
                    <div className="flex items-center justify-between"><LevelBadge level={l.level} />
                      <span className={full ? "text-xs font-medium text-destructive" : "text-xs font-medium text-primary"}>{full ? "満席" : `残り${l.capacity - l.booked}枠`}</span></div>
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
