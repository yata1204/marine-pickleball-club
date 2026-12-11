import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { adminCancelReservation, adminGetLesson } from "@/lib/admin.functions";
import { formatDate, hm, reservationStatus, todayJst, yen } from "@/lib/rules";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { NotAdmin } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/admin/_guard/lessons/$lessonId/reservations")({
  head: () => Meta("予約者一覧", "レッスンの予約者を確認します。"),
  component: List,
});

const dt = (s: string) => new Date(s).toLocaleString("ja-JP", { dateStyle: "short", timeStyle: "short" });

function List() {
  const { lessonId } = Route.useParams();
  const fn = useServerFn(adminGetLesson);
  const cancelFn = useServerFn(adminCancelReservation);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-lesson", lessonId], queryFn: () => fn({ data: { id: lessonId } }), retry: false });
  const [target, setTarget] = useState<{ id: string; name: string; email: string; amount: number } | null>(null);
  const cancel = useMutation({
    mutationFn: (input: { id: string; reason: string; notify: boolean }) => cancelFn({ data: input }),
    onSuccess: async (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("予約をキャンセルしました（全額返金）"); setTarget(null);
      await qc.invalidateQueries();
    },
    onError: () => toast.error("キャンセルに失敗しました"),
  });
  if (q.isError) return <NotAdmin />;
  if (q.isLoading) return <p className="p-10 text-center text-muted-foreground">読み込み中…</p>;
  if (!q.data) return <p className="p-10 text-center">レッスンが見つかりません。</p>;
  const { lesson: l, reservations, watchers } = q.data;
  const booked = reservations.filter((r) => r.status === "booked").length;
  const today = todayJst();
  return (
    <>
      <PageHeader eyebrow="Reservations" title="予約者一覧">{l.title}・{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}（{booked}/{l.capacity}名）</PageHeader>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="card-soft overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-secondary/60 text-muted-foreground"><tr><th className="p-3">氏名</th><th className="p-3">メール</th><th className="p-3">電話</th><th className="p-3">レンタル</th><th className="p-3">支払額</th><th className="p-3">予約日時</th><th className="p-3">状態</th><th className="p-3">操作</th></tr></thead>
            <tbody className="divide-y divide-border">
              {reservations.length === 0 ? <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">予約者はいません</td></tr> :
                reservations.map((r) => <tr key={r.id}><td className="p-3 font-medium">{r.name}</td><td className="p-3">{r.email}</td><td className="p-3">{r.phone}</td>
                  <td className="p-3">{[r.rent_paddle && "パドル", r.rent_shoes && "シューズ"].filter(Boolean).join("・") || "なし"}</td><td className="p-3">{yen(r.amount)}</td><td className="p-3">{dt(r.created_at)}</td>
                  <td className="p-3"><span className={r.status === "booked" ? "font-medium text-primary" : "text-muted-foreground"}>{reservationStatus(r, l.lesson_date, today)}</span>
                    {r.status !== "booked" && r.cancelled_by === "admin" && r.cancel_reason && <span className="block text-xs text-muted-foreground">理由：{r.cancel_reason}</span>}</td>
                  <td className="p-3">{r.status === "booked" && l.lesson_date >= today && <Button size="sm" variant="outline" className="rounded-full" onClick={() => setTarget({ id: r.id, name: r.name, email: r.email, amount: r.amount })}>キャンセル</Button>}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="card-soft p-5"><h2 className="font-medium">空き枠通知の登録者（{watchers.length}名）</h2>
          <ul className="mt-2 text-sm text-muted-foreground">{watchers.map((w) => <li key={w.id}>{w.name}（{w.email}）</li>)}</ul></div>
        <Button asChild variant="outline" className="rounded-full"><Link to="/admin">ダッシュボードへ戻る</Link></Button>
      </div>
      <Dialog open={!!target} onOpenChange={(o) => { if (!o) setTarget(null); }}>
        <DialogContent>
          {target && (
            <form className="space-y-4" onSubmit={(e) => {
              e.preventDefault(); const f = new FormData(e.currentTarget);
              cancel.mutate({ id: target.id, reason: String(f.get("reason") ?? ""), notify: f.get("notify") === "on" });
            }}>
              <DialogHeader>
                <DialogTitle>予約をキャンセルしますか？</DialogTitle>
                <DialogDescription>{target.name} 様（{target.email}）の予約を運営側の都合で取り消します。お支払い済みの {yen(target.amount)} は全額返金の扱いになります。</DialogDescription>
              </DialogHeader>
              <Field label="理由（任意・お詫びの連絡に記載されます）"><textarea name="reason" maxLength={200} rows={3} className={inputCls} /></Field>
              <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="notify" defaultChecked className="size-4 accent-[var(--primary)]" />登録メールアドレス宛にお詫びの連絡を送る</label>
              <p className="text-xs text-muted-foreground">現在メールは実際には送信されず、「通知の記録」に内容が残ります。</p>
              <DialogFooter>
                <Button type="button" variant="outline" className="rounded-full" onClick={() => setTarget(null)}>やめる</Button>
                <Button type="submit" variant="destructive" disabled={cancel.isPending} className="rounded-full">{cancel.isPending ? "処理中…" : "キャンセルを確定する"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
