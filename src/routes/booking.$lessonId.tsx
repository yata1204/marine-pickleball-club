import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lessonQuery } from "./lessons.$lessonId";
import { ADMIN_CANCEL_NOTE, CANCEL_POLICY, RENTAL_NOTE, formatDate, hm, lessonPrice, rentalFee, todayJst, yen } from "@/lib/rules";
import { useSession } from "@/hooks/use-session";
import { useBookedLessons } from "@/hooks/use-booked";
import { LoginForm } from "@/components/LoginForm";
import { PageHeader, Meta, Field, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export const BOOKING_DRAFT = "pickle_booking_draft";

export const Route = createFileRoute("/booking/$lessonId")({
  head: () => Meta("予約内容の入力", "予約に必要な情報を入力します。"),
  loader: ({ context, params }) => { if (!/^[0-9a-f-]{36}$/.test(params.lessonId)) throw notFound(); return context.queryClient.ensureQueryData(lessonQuery(params.lessonId)); },
  component: Booking,
  notFoundComponent: () => <p className="p-10 text-center">レッスンが見つかりません。</p>,
  errorComponent: () => <p className="p-10 text-center">読み込みに失敗しました。</p>,
});

function Booking() {
  const { lessonId } = Route.useParams();
  const { data: l } = useSuspenseQuery(lessonQuery(lessonId));
  const navigate = useNavigate();
  const [pre, setPre] = useState({ name: "", email: "", phone: "" });
  const [rent, setRent] = useState({ paddle: false, shoes: false });
  const { member, isAdmin, ready } = useSession();
  const uid = member?.user.id;
  const reserved = useBookedLessons().includes(lessonId);
  // ログインすると、その場で登録済みの氏名などを入力欄に反映する
  useEffect(() => { if (!uid) return; (async () => {
    const { data: p } = await supabase.from("profiles").select("full_name,email,phone").eq("id", uid).maybeSingle();
    if (p) setPre({ name: p.full_name, email: p.email, phone: p.phone });
  })(); }, [uid]);
  const amount = lessonPrice(l.start_time, l.end_time);
  const rental = rentalFee(rent.paddle, rent.shoes);
  if (l.lesson_date < todayJst()) return <p className="p-10 text-center">このレッスンは終了しました。<Link to="/" className="text-primary underline">一覧へ戻る</Link></p>;
  if (reserved) return <p className="p-10 text-center">このレッスンはすでに予約済みです。<Link to="/mypage" className="text-primary underline">マイページで予約を確認する</Link></p>;
  if (l.booked >= l.capacity) return <p className="p-10 text-center">このレッスンは満席です。<Link to="/lessons/$lessonId" params={{ lessonId }} className="text-primary underline">詳細へ戻る</Link></p>;
  return (
    <>
      <PageHeader eyebrow="Booking" title="予約内容の入力" />
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-8 sm:px-6">
        <div className="card-soft p-6">
          <h2 className="font-display text-lg font-semibold">{l.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{formatDate(l.lesson_date)} {hm(l.start_time)}〜{hm(l.end_time)}・{l.court}・{l.coach}</p>
          <p className="mt-3 text-lg font-semibold">レッスン料金 {yen(amount)}</p>
        </div>
        {ready && isAdmin && <p className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">運営者アカウントでログイン中のため、予約はできません。運営用画面からログアウトしてご利用ください。</p>}
        {ready && !member && !isAdmin && (
          <LoginForm mode="member" onSuccess={() => undefined}>
            <div><h3 className="font-medium">会員の方はログイン</h3>
              <p className="mt-1 text-sm text-muted-foreground">ログインすると、登録済みの氏名などが自動で入力されます。ログインせずにこのまま予約することもできます。</p></div>
          </LoginForm>
        )}
      <form key={pre.email} className="space-y-5" onSubmit={(e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget);
        sessionStorage.setItem(BOOKING_DRAFT, JSON.stringify({ lessonId, name: f.get("name"), email: f.get("email"), phone: f.get("phone"), rentPaddle: rent.paddle, rentShoes: rent.shoes, agreed: true }));
        navigate({ to: "/pay/$lessonId", params: { lessonId } });
      }}>
        <div className="card-soft space-y-4 p-6">
          <h3 className="font-medium">予約者情報</h3>
          <Field label="氏名"><input name="name" required maxLength={100} defaultValue={pre.name} className={inputCls} /></Field>
          <Field label="メールアドレス"><input name="email" type="email" required defaultValue={pre.email} className={inputCls} /></Field>
          <Field label="電話番号"><input name="phone" type="tel" required pattern="[0-9+\-() ]{8,20}" defaultValue={pre.phone} placeholder="090-1234-5678" className={inputCls} /></Field>
          <fieldset className="space-y-2 text-sm"><legend className="font-medium">レンタル（{RENTAL_NOTE}）</legend>
            <label className="flex items-center gap-2"><input type="checkbox" name="paddle" checked={rent.paddle} onChange={(e) => setRent((r) => ({ ...r, paddle: e.target.checked }))} className="size-4 accent-[var(--primary)]" />パドル</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="shoes" checked={rent.shoes} onChange={(e) => setRent((r) => ({ ...r, shoes: e.target.checked }))} className="size-4 accent-[var(--primary)]" />室内シューズ</label>
          </fieldset>
          <dl className="space-y-1.5 border-t border-border pt-4 text-sm" aria-live="polite">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">レッスン料金</dt><dd>{yen(amount)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">レンタル料金</dt><dd>{yen(rental)}</dd></div>
            <div className="flex justify-between gap-3 text-lg font-semibold"><dt>合計</dt><dd>{yen(amount + rental)}</dd></div>
          </dl>
        </div>
        <div className="card-soft space-y-3 p-6 text-sm">
          <h3 className="font-medium">ご予約にあたっての同意事項</h3>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>キャンセル料：{CANCEL_POLICY}（受講日基準）。</li>
            <li>{ADMIN_CANCEL_NOTE}</li>
            <li>体調不良時は無理をせず受講をお控えください。レッスン中の怪我・事故について、当教室の故意または重大な過失による場合を除き責任を負いかねます。</li>
            <li>コーチ・スタッフの指示に従い、他の受講者への迷惑行為はお控えください。</li>
            <li>レッスン中に撮影した写真を教室の紹介に使用する場合があります（掲載を希望しない場合はお申し出ください）。</li>
            <li>入力いただいた個人情報は、予約管理とご連絡のためにのみ利用します。</li>
          </ul>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" required className="size-4 accent-[var(--primary)]" />上記に同意します</label>
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button asChild variant="outline" className="rounded-full"><Link to="/lessons/$lessonId" params={{ lessonId }}>戻る</Link></Button>
          <Button type="submit" disabled={isAdmin} className="rounded-full">支払いに進む</Button>
        </div>
      </form>
      </div>
    </>
  );
}
