import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listMyReservations, cancelMyReservation } from "@/lib/member.functions";
import { cancelFee, formatDate, hm, yen } from "@/lib/rules";
import { signOutAll } from "@/components/AuthWatcher";
import { GENDERS } from "../signup";
import { PageHeader, LevelBadge, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/mypage")({
  head: () => Meta("マイページ", "予約・受講履歴とプロフィールを確認できます。"),
  component: MyPage,
});

function MyPage() {
  const list = useServerFn(listMyReservations);
  const cancel = useServerFn(cancelMyReservation);
  const q = useQuery(queryOptions({ queryKey: ["my-reservations"], queryFn: () => list() }));
  const qc = useQueryClient(); const navigate = useNavigate();
  return (
    <>
      <PageHeader eyebrow="My page" title="マイページ" />
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold">予約・受講履歴</h2>
          {q.isLoading && <p className="text-sm text-muted-foreground">読み込み中…</p>}
          {q.data?.length === 0 && <p className="card-soft p-6 text-sm text-muted-foreground">予約はまだありません。<Link to="/" className="text-primary underline">レッスンを探す</Link></p>}
          {q.data?.map((r) => { const l = r.lessons; if (!l) return null; const booked = r.status === "booked";
            const fee = cancelFee(r.amount, l.lesson_date); const past = l.lesson_date < new Date().toISOString().slice(0, 10);
            return (
              <div key={r.id} className="card-soft grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><LevelBadge level={l.level} /><span className={booked ? "text-xs text-primary" : "text-xs text-muted-foreground"}>{booked ? (past ? "受講済み" : "予約済み") : r.cancelled_by === "admin" || r.cancelled_by === "lesson" ? "運営によりキャンセル（全額返金）" : `キャンセル済み（キャンセル料 ${yen(r.cancel_fee ?? 0)}）`}</span></div>
                  <p className="mt-1 truncate font-display text-lg font-semibold">{l.title}</p>
                  <p className="text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.court}・{yen(r.amount)}</p>
                </div>
                {booked && !past && <Button variant="outline" size="sm" className="shrink-0 rounded-full" onClick={async () => {
                  if (!confirm(`キャンセルしますか？\nキャンセル料：${yen(fee)}（返金：${yen(r.amount - fee)}）`)) return;
                  const res = await cancel({ data: { id: r.id } }).catch(() => ({ ok: false as const, error: "キャンセルに失敗しました" }));
                  if (res.ok) toast.success("キャンセルしました"); else toast.error(res.error);
                  await qc.invalidateQueries();
                }}>キャンセル</Button>}
              </div>); })}
        </section>
        <Profile />
        <PasswordChange />
        <Button variant="outline" className="rounded-full" onClick={async () => { await signOutAll(qc); navigate({ to: "/login", replace: true }); }}>ログアウト</Button>
      </div>
    </>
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
        <Field label="性別"><select name="gender" defaultValue={p.gender} className={inputCls}>{[...new Set([...GENDERS, p.gender])].filter(Boolean).map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="電話番号"><input name="phone" type="tel" defaultValue={p.phone} className={inputCls} /></Field>
        <Field label="メールアドレス"><input name="email" type="email" required defaultValue={p.email} className={inputCls} /></Field>
      </div>
      <Button type="submit" className="rounded-full">保存する</Button>
    </form>
  );
}

function PasswordChange() {
  return (
    <form className="card-soft space-y-4 p-6" onSubmit={async (e) => {
      e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
      const { error } = await supabase.auth.updateUser({ password: String(f.get("pw")), current_password: String(f.get("cur")) } as never);
      if (error) { toast.error("変更できませんでした。現在のパスワードをご確認ください。"); return; }
      form.reset(); toast.success("パスワードを変更しました");
    }}>
      <h2 className="font-display text-xl font-semibold">パスワードの変更</h2>
      <Field label="現在のパスワード"><input name="cur" type="password" required className={inputCls} /></Field>
      <Field label="新しいパスワード（6文字以上）"><input name="pw" type="password" minLength={6} required className={inputCls} /></Field>
      <Button type="submit" className="rounded-full">変更する</Button>
    </form>
  );
}
