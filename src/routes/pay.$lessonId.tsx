import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { payAndBook } from "@/lib/public.functions";
import { lessonQuery } from "./lessons.$lessonId";
import { BOOKING_DRAFT } from "./booking.$lessonId";
import { formatDate, hm, lessonPrice, rentalFee, yen } from "@/lib/rules";
import { Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pay/$lessonId")({
  head: () => Meta("PayPayでお支払い", "PayPayでレッスン料金を支払います（テスト）。"),
  loader: ({ context, params }) => { if (!/^[0-9a-f-]{36}$/.test(params.lessonId)) throw notFound(); return context.queryClient.ensureQueryData(lessonQuery(params.lessonId)); },
  component: Pay,
  notFoundComponent: () => <p className="p-10 text-center">レッスンが見つかりません。</p>,
  errorComponent: () => <p className="p-10 text-center">読み込みに失敗しました。</p>,
});

function Pay() {
  const { lessonId } = Route.useParams();
  const { data: l } = useSuspenseQuery(lessonQuery(lessonId));
  const pay = useServerFn(payAndBook);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { const raw = sessionStorage.getItem(BOOKING_DRAFT); const d = raw ? JSON.parse(raw) as Record<string, unknown> : null; setDraft(d && d["lessonId"] === lessonId ? d : {}); }, [lessonId]);
  const lessonFee = lessonPrice(l.start_time, l.end_time);
  const rental = rentalFee(draft?.["rentPaddle"] === true, draft?.["rentShoes"] === true);
  if (draft && !draft["name"]) return <p className="p-10 text-center">予約内容が見つかりません。<Link to="/booking/$lessonId" params={{ lessonId }} className="text-primary underline">入力に戻る</Link></p>;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
        <div className="bg-destructive px-6 py-4 text-center text-lg font-bold text-destructive-foreground">PayPay <span className="text-xs font-normal">（テスト用の仮画面）</span></div>
        <div className="space-y-4 p-6 text-center">
          <p className="text-sm text-muted-foreground">支払い先：Marine Pickleball Club</p>
          <p className="font-display text-4xl font-semibold">{draft ? yen(lessonFee + rental) : "…"}</p>
          {rental > 0 && <p className="text-xs text-muted-foreground">レッスン料金 {yen(lessonFee)} ＋ レンタル料金 {yen(rental)}</p>}
          <p className="text-sm">{l.title}<br />{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}</p>
          {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
          <Button disabled={!draft || busy} className="w-full rounded-full" onClick={async () => {
            setBusy(true); setError("");
            const r = await pay({ data: draft as never }).catch(() => ({ ok: false as const, error: "支払いに失敗しました。入力内容をご確認ください。" }));
            setBusy(false);
            if (!r.ok) { setError(r.error); return; }
            sessionStorage.removeItem(BOOKING_DRAFT);
            await qc.invalidateQueries();
            navigate({ to: "/complete", search: { id: r.reservationId }, replace: true });
          }}>{busy ? "処理中…" : "支払う"}</Button>
          <Button asChild variant="ghost" className="w-full rounded-full"><Link to="/booking/$lessonId" params={{ lessonId }}>キャンセルして戻る</Link></Button>
        </div>
      </div>
    </div>
  );
}
