import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetLesson } from "@/lib/admin.functions";
import { formatDate, hm, yen } from "@/lib/rules";
import { PageHeader, Meta } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { NotAdmin } from "./admin.index";

export const Route = createFileRoute("/_authenticated/admin/lessons/$lessonId/reservations")({
  head: () => Meta("予約者一覧", "レッスンの予約者を確認します。"),
  component: List,
});

const dt = (s: string) => new Date(s).toLocaleString("ja-JP", { dateStyle: "short", timeStyle: "short" });

function List() {
  const { lessonId } = Route.useParams();
  const fn = useServerFn(adminGetLesson);
  const q = useQuery({ queryKey: ["admin-lesson", lessonId], queryFn: () => fn({ data: { id: lessonId } }), retry: false });
  if (q.isError) return <NotAdmin />;
  if (q.isLoading) return <p className="p-10 text-center text-muted-foreground">読み込み中…</p>;
  if (!q.data) return <p className="p-10 text-center">レッスンが見つかりません。</p>;
  const { lesson: l, reservations, watchers } = q.data;
  const booked = reservations.filter((r) => r.status === "booked").length;
  return (
    <>
      <PageHeader eyebrow="Reservations" title="予約者一覧">{l.title}・{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}（{booked}/{l.capacity}名）</PageHeader>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="card-soft overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-secondary/60 text-muted-foreground"><tr><th className="p-3">氏名</th><th className="p-3">メール</th><th className="p-3">電話</th><th className="p-3">レンタル</th><th className="p-3">支払額</th><th className="p-3">予約日時</th><th className="p-3">状態</th></tr></thead>
            <tbody className="divide-y divide-border">
              {reservations.length === 0 ? <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">予約者はいません</td></tr> :
                reservations.map((r) => <tr key={r.id}><td className="p-3 font-medium">{r.name}</td><td className="p-3">{r.email}</td><td className="p-3">{r.phone}</td>
                  <td className="p-3">{[r.rent_paddle && "パドル", r.rent_shoes && "シューズ"].filter(Boolean).join("・") || "なし"}</td><td className="p-3">{yen(r.amount)}</td><td className="p-3">{dt(r.created_at)}</td>
                  <td className="p-3">{r.status === "booked" ? "予約済み" : `キャンセル（${r.cancel_reason ?? ""}・料金${yen(r.cancel_fee ?? 0)}）`}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="card-soft p-5"><h2 className="font-medium">空き枠通知の登録者（{watchers.length}名）</h2>
          <ul className="mt-2 text-sm text-muted-foreground">{watchers.map((w) => <li key={w.id}>{w.name}（{w.email}）</li>)}</ul></div>
        <Button asChild variant="outline" className="rounded-full"><Link to="/admin">ダッシュボードへ戻る</Link></Button>
      </div>
    </>
  );
}
