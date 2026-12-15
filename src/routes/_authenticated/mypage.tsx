import { createFileRoute, Link, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { listMyReservations, cancelMyReservation, unwatchVacancy } from "@/lib/member.functions";
import { PASSWORD_HINT, PASSWORD_MIN, cancelFee, formatDate, hm, memberStatusKey, paginate, todayJst, yen } from "@/lib/rules";
import { changePassword } from "@/lib/password-change";
import { FilterChips, Pager } from "@/components/ListControls";
import { useWatches } from "@/hooks/use-booked";
import { signOutAll } from "@/components/AuthWatcher";
import { GENDERS } from "../signup";
import { PageHeader, LevelBadge, Meta, Field, SelectInput, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";

const FILTERS = [["booked", "予約済み"], ["attended", "受講済み"], ["member_cancel", "キャンセル済み"], ["admin_cancel", "運営によりキャンセル"], ["all", "全て"]] as const;

export const Route = createFileRoute("/_authenticated/mypage")({
  validateSearch: z.object({ status: z.string().default("booked").catch("booked"), page: z.number().int().default(1).catch(1) }),
  search: { middlewares: [stripSearchParams({ status: "booked", page: 1 })] },
  head: () => Meta("マイページ", "予約・受講履歴とプロフィールを確認できます。"),
  component: MyPage,
});

function MyPage() {
  const list = useServerFn(listMyReservations);
  const cancel = useServerFn(cancelMyReservation);
  const q = useQuery(queryOptions({ queryKey: ["my-reservations"], queryFn: () => list() }));
  const qc = useQueryClient(); const navigate = useNavigate();
  const search = Route.useSearch(); const setSearch = Route.useNavigate();
  const set = (patch: Partial<typeof search>) => setSearch({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false });
  const today = todayJst();
  const status = FILTERS.some(([v]) => v === search.status) ? search.status : "booked";
  const rows = (q.data ?? []).flatMap((r) => (r.lessons ? [{ r, l: r.lessons, key: memberStatusKey(r, r.lessons.lesson_date, today) }] : []));
  // 予約済みは開催日が近い順、それ以外は開催日が新しい順
  const dir = status === "booked" ? 1 : -1;
  const filtered = rows.filter((x) => status === "all" || x.key === status)
    .sort((a, b) => dir * `${a.l.lesson_date}${a.l.start_time}`.localeCompare(`${b.l.lesson_date}${b.l.start_time}`));
  const pg = paginate(filtered, search.page);
  return (
    <>
      <PageHeader eyebrow="My page" title="マイページ" />
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold">予約・受講履歴</h2>
          {q.isLoading && <p className="text-sm text-muted-foreground">読み込み中…</p>}
          {q.data && rows.length === 0 && <p className="card-soft p-6 text-sm text-muted-foreground">予約はまだありません。<Link to="/" className="text-primary underline">レッスンを探す</Link></p>}
          {rows.length > 0 && <FilterChips label="予約の状態" options={FILTERS} value={status} onChange={(v) => set({ status: v, page: 1 })} />}
          {rows.length > 0 && filtered.length === 0 && <p className="card-soft p-6 text-sm text-muted-foreground">該当する予約はありません。</p>}
          {pg.items.map(({ r, l, key }) => { const booked = r.status === "booked"; const past = key === "attended";
            const fee = cancelFee(r.amount, l.lesson_date);
            return (
              <div key={r.id} className="card-soft grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><LevelBadge level={l.level} /><span className={booked ? "text-xs text-primary" : "text-xs text-muted-foreground"}>{key === "attended" ? "受講済み" : key === "booked" ? "予約済み" : key === "admin_cancel" ? "運営によりキャンセル（全額返金）" : `キャンセル済み（キャンセル料 ${yen(r.cancel_fee ?? 0)}）`}</span></div>
                  <p className="mt-1 truncate font-display text-lg font-semibold">{key === "booked" ? <Link to="/lessons/$lessonId" params={{ lessonId: r.lesson_id }} className="underline-offset-4 hover:text-primary hover:underline">{l.title}</Link> : l.title}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.court}・{yen(r.amount)}</p>
                </div>
                {booked && !past && <Button variant="outline" size="sm" className="shrink-0 rounded-full" onClick={async () => {
                  if (!confirm(`キャンセルしますか？\nキャンセル料：${yen(fee)}（返金：${yen(r.amount - fee)}）`)) return;
                  const res = await cancel({ data: { id: r.id } }).catch(() => ({ ok: false as const, error: "キャンセルに失敗しました" }));
                  if (res.ok) toast.success("キャンセルしました"); else toast.error(res.error);
                  await qc.invalidateQueries();
                }}>キャンセル</Button>}
              </div>); })}
          <Pager page={pg.page} pages={pg.pages} onChange={(p) => set({ page: p })} />
          <Watches />
        </section>
        <Profile />
        <PasswordChange />
        <Button variant="outline" className="rounded-full" onClick={async () => { await signOutAll(qc); navigate({ to: "/login", replace: true }); }}>ログアウト</Button>
      </div>
    </>
  );
}

/** 登録中の空き枠通知（開催前のレッスンのみ）。停止はここから行う */
function Watches() {
  const rows = useWatches();
  const stop = useServerFn(unwatchVacancy);
  const qc = useQueryClient();
  return (
    <div className="space-y-3 pt-4">
      <h3 className="border-l-4 border-primary pl-3 font-display text-lg font-semibold">空き枠通知</h3>
      {rows.length === 0 && <p className="card-soft p-5 text-sm text-muted-foreground">登録中の空き枠通知はありません。</p>}
      {rows.map((w) => (
        <div key={w.lesson_id} className="card-soft grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2"><LevelBadge level={w.level} /><span className="text-xs text-muted-foreground">{w.booked >= w.capacity ? "満席" : `残り${w.capacity - w.booked}枠`}</span></div>
            <p className="mt-1 truncate font-display text-lg font-semibold"><Link to="/lessons/$lessonId" params={{ lessonId: w.lesson_id }} className="underline-offset-4 hover:text-primary hover:underline">{w.title}</Link></p>
            <p className="text-sm text-muted-foreground">{formatDate(w.lesson_date)} {hm(w.start_time)}〜{hm(w.end_time)}・{w.court}・{w.coach}</p>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 rounded-full" onClick={async () => {
            const res = await stop({ data: { lessonId: w.lesson_id } }).catch(() => ({ ok: false as const }));
            if (res.ok) toast.success("空き枠通知を停止しました"); else toast.error("停止できませんでした。時間をおいてもう一度お試しください。");
            await qc.invalidateQueries({ queryKey: ["my-watches"] });
          }}>通知を停止</Button>
        </div>))}
    </div>
  );
}

function Profile() {
  const [p, setP] = useState<{ id: string; full_name: string; birth_month: string; gender: string; phone: string; email: string } | null>(null);
  useEffect(() => { (async () => { const { data: u } = await supabase.auth.getUser();
    const { data } = await supabase.from("profiles").select("id,full_name,birth_month,gender,phone,email").eq("id", u.user?.id ?? "").maybeSingle(); setP(data); })(); }, []);
  if (!p) return null;
  return (
    <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); const email = String(f.get("email"));
      const { error } = await supabase.from("profiles").update({ full_name: String(f.get("name")), birth_month: String(f.get("birth")), gender: String(f.get("gender")), phone: String(f.get("phone")) }).eq("id", p.id);
      if (error) { toast.error("保存できませんでした"); return; }
      if (email !== p.email) {
        const r = await supabase.auth.updateUser({ email });
        if (r.error) { toast.error("メールアドレスを変更できませんでした"); return; }
        toast.success("保存しました。新しいメールアドレスに確認メールを送信しました。"); return;
      }
      toast.success("保存しました");
    }}>
      <h2 className="font-display text-xl font-semibold">プロフィール</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="氏名"><input name="name" required defaultValue={p.full_name} className={inputCls} /></Field>
        <Field label="生年月"><input name="birth" type="month" defaultValue={p.birth_month} className={inputCls} /></Field>
        <Field label="性別"><SelectInput name="gender" defaultValue={p.gender}>{[...new Set([...GENDERS, p.gender])].filter(Boolean).map((g) => <option key={g}>{g}</option>)}</SelectInput></Field>
        <Field label="電話番号"><input name="phone" type="tel" defaultValue={p.phone} className={inputCls} /></Field>
        <Field label="メールアドレス"><input name="email" type="email" required defaultValue={p.email} className={inputCls} /></Field>
      </div>
      <Button type="submit" className="rounded-full">保存する</Button>
    </form>
  );
}

function PasswordChange() {
  const [busy, setBusy] = useState(false);
  return (
    <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
      e.preventDefault(); if (busy) return;
      const form = e.currentTarget; const f = new FormData(form);
      setBusy(true);
      try {
        const result = await changePassword(supabase.auth, String(f.get("cur")), String(f.get("pw")), String(f.get("pw2")));
        if (!result.ok) { toast.error(result.error); return; }
        form.reset(); toast.success("パスワードを変更しました");
      } catch {
        toast.error("変更できませんでした。時間をおいてもう一度お試しください。");
      } finally { setBusy(false); }
    }}>
      <h2 className="font-display text-xl font-semibold">パスワードの変更</h2>
      <PasswordInput label="現在のパスワード" name="cur" required autoComplete="current-password" className={inputCls} />
      <PasswordInput label={`新しいパスワード（${PASSWORD_HINT}）`} name="pw" minLength={PASSWORD_MIN} maxLength={72} required autoComplete="new-password" className={inputCls} />
      <PasswordInput label="新しいパスワード（確認）" name="pw2" minLength={PASSWORD_MIN} maxLength={72} required autoComplete="new-password" className={inputCls} />
      <Button type="submit" disabled={busy} className="rounded-full">{busy ? "変更中…" : "変更する"}</Button>
    </form>
  );
}
