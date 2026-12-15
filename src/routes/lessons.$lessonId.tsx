import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { getPublicLesson } from "@/lib/public.functions";
import { watchVacancy } from "@/lib/member.functions";
import { useSession } from "@/hooks/use-session";
import { ADMIN_CANCEL_NOTE, BELONGINGS, CANCEL_POLICY, RENTAL_NOTE, formatDate, hm, lessonPrice, todayJst, yen } from "@/lib/rules";
import { useBookedLessons, useWatches } from "@/hooks/use-booked";
import { PageHeader, LevelBadge, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const lessonQuery = (id: string) => queryOptions({ queryKey: ["public-lesson", id], queryFn: async () => { const l = await getPublicLesson({ data: { id } }); if (!l) throw notFound(); return l; } });

export const Route = createFileRoute("/lessons/$lessonId")({
  head: () => Meta("レッスン詳細", "レッスンの内容と空き状況を確認できます。"),
  loader: ({ context, params }) => { if (!/^[0-9a-f-]{36}$/.test(params.lessonId)) throw notFound(); return context.queryClient.ensureQueryData(lessonQuery(params.lessonId)); },
  component: Detail,
  notFoundComponent: () => <p className="p-10 text-center">レッスンが見つかりません。<Link to="/" className="text-primary underline">一覧へ</Link></p>,
  errorComponent: () => <p className="p-10 text-center">読み込みに失敗しました。</p>,
});


function Detail() {
  const { lessonId } = Route.useParams();
  const { data: l } = useSuspenseQuery(lessonQuery(lessonId));
  const full = l.booked >= l.capacity;
  const ended = l.lesson_date < todayJst();
  const reserved = useBookedLessons().includes(l.id);
  const watching = useWatches().some((w) => w.lesson_id === l.id);
  // 一覧で使っていた絞り込みを保ったまま戻る
  const [listSearch, setListSearch] = useState<{ view?: string; date?: string; coach?: string }>({});
  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem("mpc_list_search") ?? "{}") as Record<string, unknown>;
    const pick = (k: string) => (typeof s[k] === "string" && s[k] ? { [k]: s[k] } : {});
    setListSearch({ ...pick("view"), ...pick("date"), ...pick("coach") }); } catch { /* 保存がなければ絞り込みなしで戻る */ } }, []);
  const rows: [string, string][] = [["日付", formatDate(l.lesson_date)], ["時間", `${hm(l.start_time)}〜${hm(l.end_time)}`], ["コート", l.court], ["コーチ", l.coach], ["定員", `${l.capacity}名（予約${l.booked}名）`], ["料金", `${yen(lessonPrice(l.start_time, l.end_time))}（1時間3,000円）。レンタル：${RENTAL_NOTE}`], ["持ち物", BELONGINGS], ["キャンセル料", `${CANCEL_POLICY}。${ADMIN_CANCEL_NOTE}`]];
  return (
    <>
      <PageHeader eyebrow="Lesson detail" title={l.title}><LevelBadge level={l.level} /></PageHeader>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <Button asChild variant="ghost" className="rounded-full"><Link to="/" search={listSearch}><ArrowLeft className="size-4" />レッスン一覧へ戻る</Link></Button>
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-8 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card-soft space-y-4 p-6">
          <p>{l.description}</p>
          <dl className="divide-y divide-border text-sm">
            {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] py-2.5"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>
        <aside className="space-y-4">
          <div className="card-soft p-6">
            <p className="text-sm text-muted-foreground">空き状況</p>
            <p className="mt-1 font-display text-3xl font-semibold">{ended ? "終了" : reserved ? "予約済み" : full ? "満席" : `残り${l.capacity - l.booked}枠`}</p>
            {ended ? <p className="mt-4 text-sm text-muted-foreground">このレッスンは終了しました。</p> : reserved ?
              <p className="mt-4 text-sm text-muted-foreground">このレッスンは予約済みです。同じレッスンを重ねて予約することはできません。<Link to="/mypage" className="text-primary underline">マイページで予約を確認する</Link></p> : full ? (watching ? <Watching /> : <WatchForm lessonId={l.id} />) : <>
              <Button asChild className="mt-4 w-full rounded-full"><Link to="/booking/$lessonId" params={{ lessonId: l.id }}>予約へ進む</Link></Button>
              {watching && <Watching />}</>}
            <Button asChild variant="outline" className="mt-3 w-full rounded-full"><Link to="/" search={listSearch}>戻る</Link></Button>
          </div>
        </aside>
      </div>
    </>
  );
}

/** 登録済みの案内。停止はマイページに統一する */
function Watching() {
  return <p className="mt-4 rounded-xl bg-secondary p-3 text-sm" role="status">空き枠通知を登録済みです。空きが出たら、ご登録のメールアドレスにお知らせします。通知の停止は<Link to="/mypage" className="text-primary underline">マイページ</Link>から行えます。</p>;
}

function WatchForm({ lessonId }: { lessonId: string }) {
  const watch = useServerFn(watchVacancy);
  const qc = useQueryClient();
  const { member, ready } = useSession();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  if (state === "done") return <Watching />;
  if (!ready) return <p className="mt-4 text-sm text-muted-foreground">空きが出たときにお知らせします。</p>;
  // 氏名・メールは入力させず、ログイン中の本人の情報で登録する
  if (!member) return (
    <div className="mt-4 space-y-3">
      <p className="text-sm text-muted-foreground">空きが出たときにお知らせします。空き枠通知の登録にはログインが必要です。</p>
      <Button asChild className="w-full rounded-full"><Link to="/login" search={{ lesson: lessonId }}>ログインして通知を受け取る</Link></Button>
      <Button asChild variant="outline" className="w-full rounded-full"><Link to="/signup">新規登録</Link></Button>
    </div>
  );
  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm text-muted-foreground">空きが出たときに、ご登録のメールアドレスにお知らせします。</p>
      {state === "error" && <p className="text-sm text-destructive" role="alert">登録に失敗しました。時間をおいてもう一度お試しください。</p>}
      <Button type="button" disabled={state === "busy"} className="w-full rounded-full" onClick={async () => {
        setState("busy");
        const r = await watch({ data: { lessonId } }).catch(() => ({ ok: false }));
        if (r.ok) await qc.invalidateQueries({ queryKey: ["my-watches"] });
        setState(r.ok ? "done" : "error");
      }}>空き枠の通知を受け取る</Button>
    </div>
  );
}
