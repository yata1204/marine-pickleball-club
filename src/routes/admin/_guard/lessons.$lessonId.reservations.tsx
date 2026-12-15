import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { adminCancelReservation, adminGetLesson } from "@/lib/admin.functions";
import { formatDate, hm, reservationStatus, reservationStatusKey, todayJst, yen } from "@/lib/rules";
import { FilterChips } from "@/components/ListControls";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { NotAdmin } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FILTERS = [["booked", "予約済み"], ["attended", "受講済み"], ["member_cancel", "受講者キャンセル"], ["admin_cancel", "運営キャンセル"], ["lesson_cancel", "開催中止"], ["all", "全て"]] as const;

export const Route = createFileRoute("/admin/_guard/lessons/$lessonId/reservations")({
  // status が空のときは、開催前なら「予約済み」、開催後なら「受講済み」を初期表示にする
  validateSearch: z.object({ status: z.string().default("").catch("") }),
  search: { middlewares: [stripSearchParams({ status: "" })] },
  head: () => Meta("予約者一覧", "レッスンの予約者を確認します。"),
  component: List,
});

const dt = (s: string) => new Date(s).toLocaleString("ja-JP", { dateStyle: "short", timeStyle: "short" });

function List() {
  const { lessonId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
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
  const status = FILTERS.some(([v]) => v === search.status) ? search.status : l.lesson_date < today ? "attended" : "booked";
  const rows = reservations.map((r) => {
    const key = reservationStatusKey(r, l.lesson_date, today);
    return {
      r, key, label: reservationStatus(r, l.lesson_date, today), active: key === "booked" || key === "attended",
      rental: [r.rent_paddle && "パドル", r.rent_shoes && "シューズ"].filter(Boolean).join("・") || "なし",
      reason: key === "admin_cancel" && r.cancel_reason ? r.cancel_reason : "",
      canCancel: key === "booked",
    };
  }).filter((x) => status === "all" || x.key === status);
  const cancelBtn = (r: (typeof reservations)[number]) => <Button size="sm" variant="outline" className="rounded-full" onClick={() => setTarget({ id: r.id, name: r.name, email: r.email, amount: r.amount })}>キャンセル</Button>;
  const empty = reservations.length === 0 ? "予約者はいません" : "該当する予約はありません";
  return (
    <>
      <PageHeader eyebrow="Reservations" title="予約者一覧">{l.title}・{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}（{booked}/{l.capacity}名）</PageHeader>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <FilterChips label="予約の状態" options={FILTERS} value={status} onChange={(v) => navigate({ to: ".", search: (prev) => ({ ...prev, status: v }), replace: true, resetScroll: false })} />
        {/* スマホ幅：1予約ごとのカード。予約日時・氏名・状態を先頭に置く */}
        <ul className="space-y-3 md:hidden">
          {rows.length === 0 && <li className="card-soft p-6 text-center text-sm text-muted-foreground">{empty}</li>}
          {rows.map(({ r, label, active, rental, reason, canCancel }) => (
            <li key={r.id} className="card-soft p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <p className="text-xs text-muted-foreground">{dt(r.created_at)}</p>
                <span className={`max-w-44 rounded-full px-2.5 py-0.5 text-right text-xs font-medium ${active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>{label}</span>
              </div>
              <p className="mt-1 font-display text-lg font-semibold break-words">{r.name}</p>
              <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
                {([["メール", r.email], ["電話", r.phone], ["レンタル", rental], ["支払額", yen(r.amount)], ...(reason ? [["理由", reason]] : [])] as [string, string][]).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{v}</dd></div>))}
              </dl>
              {canCancel && <div className="mt-3 flex justify-end">{cancelBtn(r)}</div>}
            </li>))}
        </ul>
        <div className="card-soft hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-secondary/60 text-muted-foreground"><tr><th className="p-3">予約日時</th><th className="p-3">氏名</th><th className="p-3">状態</th><th className="p-3">メール</th><th className="p-3">電話</th><th className="p-3">レンタル</th><th className="p-3">支払額</th><th className="p-3">操作</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 ? <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">{empty}</td></tr> :
                rows.map(({ r, label, active, rental, reason, canCancel }) => <tr key={r.id}><td className="p-3 whitespace-nowrap">{dt(r.created_at)}</td><td className="p-3 font-medium">{r.name}</td>
                  <td className="p-3"><span className={active ? "font-medium text-primary" : "text-muted-foreground"}>{label}</span>
                    {reason && <span className="block text-xs text-muted-foreground">理由：{reason}</span>}</td>
                  <td className="p-3">{r.email}</td><td className="p-3">{r.phone}</td><td className="p-3">{rental}</td><td className="p-3">{yen(r.amount)}</td>
                  <td className="p-3">{canCancel && cancelBtn(r)}</td></tr>)}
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
