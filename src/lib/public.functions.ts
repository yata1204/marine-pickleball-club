import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { bookedLessonIds, lessonPrice, rentalFee, todayJst, sortLessons, formatDate, hm, yen } from "./rules";

async function admin() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }

async function bookedCounts(ids: string[]) {
  if (ids.length === 0) return {} as Record<string, number>;
  const { data } = await (await admin()).from("reservations").select("lesson_id").in("lesson_id", ids).eq("status", "booked");
  const m: Record<string, number> = {};
  for (const r of data ?? []) m[r.lesson_id] = (m[r.lesson_id] ?? 0) + 1;
  return m;
}

export const listPublicLessons = createServerFn({ method: "GET" }).handler(async () => {
  // 終了したレッスンは受講者側に出さない。先の日付は制限なし
  const { data, error } = await (await admin()).from("lessons").select("*").eq("is_published", true).gte("lesson_date", todayJst());
  if (error) throw new Error("読み込みに失敗しました");
  const counts = await bookedCounts((data ?? []).map((l) => l.id));
  return sortLessons((data ?? []).map((l) => ({ ...l, booked: counts[l.id] ?? 0 })));
});

export const getPublicLesson = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { data: l } = await (await admin()).from("lessons").select("*").eq("id", data.id).eq("is_published", true).maybeSingle();
    if (!l) return null;
    const counts = await bookedCounts([l.id]);
    return { ...l, booked: counts[l.id] ?? 0 };
  });

const bookingSchema = z.object({
  lessonId: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().regex(/^[0-9+\-() ]{8,20}$/),
  rentPaddle: z.boolean(),
  rentShoes: z.boolean(),
  agreed: z.literal(true),
});

/** 仮のPayPay決済：支払い完了として予約を保存する */
export const payAndBook = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingSchema.parse(d))
  .handler(async ({ data }) => {
    const sb = await admin();
    let userId: string | null = null;
    const auth = getRequest()?.headers.get("authorization");
    if (auth?.startsWith("Bearer ")) { const { data: u } = await sb.auth.getUser(auth.slice(7)); userId = u.user?.id ?? null; }
    const { data: l } = await sb.from("lessons").select("*").eq("id", data.lessonId).eq("is_published", true).maybeSingle();
    if (!l) return { ok: false as const, error: "レッスンが見つかりません" };
    if (l.lesson_date < todayJst()) return { ok: false as const, error: "開催日を過ぎたレッスンは予約できません（お支払いは発生していません）" };
    if (userId) {
      const { data: role } = await sb.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle();
      if (role) return { ok: false as const, error: "運営者アカウントでは予約できません。運営用画面からログアウトしてお試しください。" };
      const { data: mine } = await sb.from("reservations").select("lesson_id,status").eq("user_id", userId).eq("lesson_id", l.id);
      if (bookedLessonIds(mine ?? []).includes(l.id)) return { ok: false as const, error: "このレッスンはすでに予約済みです（お支払いは発生していません）" };
    }
    const counts = await bookedCounts([l.id]);
    if ((counts[l.id] ?? 0) >= l.capacity) return { ok: false as const, error: "満席のため予約できませんでした（お支払いは発生していません）" };
    // 金額は画面の表示に頼らず、ここで計算し直す
    const lessonFee = lessonPrice(l.start_time, l.end_time);
    const rental = rentalFee(data.rentPaddle, data.rentShoes);
    const amount = lessonFee + rental;
    const ref = `PAYPAY-TEST-${Date.now()}`;
    const { data: r, error } = await sb.from("reservations").insert({
      lesson_id: l.id, user_id: userId, name: data.name, email: data.email, phone: data.phone,
      rent_paddle: data.rentPaddle, rent_shoes: data.rentShoes, amount, payment_ref: ref,
    }).select("id").single();
    if (error) { console.error(error); return { ok: false as const, error: "予約の保存に失敗しました" }; }
    await (await import("./notify.server")).recordNotifications(sb, [{
      to_email: data.email, kind: "booking", lesson_id: l.id, subject: `【予約完了】${l.title}`,
      body: `${data.name} 様\nご予約ありがとうございます。\n${formatDate(l.lesson_date)} ${hm(l.start_time)}〜${hm(l.end_time)} ${l.court}\nお支払い：${yen(amount)}（PayPay）${rental > 0 ? `\n内訳：レッスン料金 ${yen(lessonFee)}＋レンタル料金 ${yen(rental)}` : ""}\n予約番号：${r.id}`,
    }]);
    return { ok: true as const, reservationId: r.id, amount };
  });

export const watchVacancy = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ lessonId: z.string().uuid(), name: z.string().trim().min(1).max(100), email: z.string().trim().email().max(255) }).parse(d))
  .handler(async ({ data }) => {
    const { error } = await (await admin()).from("vacancy_watchers").upsert({ lesson_id: data.lessonId, name: data.name, email: data.email }, { onConflict: "lesson_id,email" });
    if (error) return { ok: false as const };
    return { ok: true as const };
  });
