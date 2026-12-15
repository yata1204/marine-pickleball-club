import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { bookedLessonIds, cancelFee, formatDate, todayJst, visibleWatches, yen } from "./rules";

export const listMyReservations = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.from("reservations").select("id,status,amount,cancel_fee,cancelled_by,created_at,lesson_id,lessons(title,level,lesson_date,start_time,end_time,court,coach)").eq("user_id", context.userId).order("created_at", { ascending: false });
  return data ?? [];
});

/** 自分が予約中のレッスンID（一覧・詳細の「予約済み」表示用） */
export const listMyBookedLessonIds = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.from("reservations").select("lesson_id,status").eq("user_id", context.userId).eq("status", "booked");
  return bookedLessonIds(data ?? []);
});

export const cancelMyReservation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("reservations").select("id,amount,status,name,email,lesson_id,lessons(id,title,lesson_date)").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!r || r.status !== "booked" || !r.lessons) return { ok: false as const, error: "キャンセルできない予約です" };
    const fee = cancelFee(r.amount, r.lessons.lesson_date);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("reservations").update({ status: "cancelled", cancel_fee: fee, cancelled_at: new Date().toISOString(), cancel_reason: "受講者によるキャンセル", cancelled_by: "member" }).eq("id", r.id);
    const n = await import("./notify.server");
    await n.recordNotifications(supabaseAdmin, [{ to_email: r.email, kind: "cancel", lesson_id: r.lesson_id, subject: `【キャンセル完了】${r.lessons.title}`, body: `${r.name} 様\n${formatDate(r.lessons.lesson_date)}「${r.lessons.title}」のキャンセルを受け付けました。キャンセル料：${yen(fee)}（返金額：${yen(r.amount - fee)}）` }]);
    await n.notifyVacancy(supabaseAdmin, r.lessons, "キャンセルがあった");
    return { ok: true as const, fee };
  });

/** 空き枠通知の登録。氏名・メールは本人のアカウント情報だけを使い、画面からは受け取らない */
export const watchVacancy = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ lessonId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = String(context.claims.email ?? "").trim();
    if (!email) return { ok: false as const };
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin) return { ok: false as const };
    const { data: lesson } = await context.supabase.from("lessons").select("id").eq("id", data.lessonId).eq("is_published", true).maybeSingle();
    if (!lesson) return { ok: false as const };
    const { data: profile } = await context.supabase.from("profiles").select("full_name").eq("id", context.userId).maybeSingle();
    const name = (profile?.full_name ?? "").trim() || email;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("vacancy_watchers").upsert({ lesson_id: lesson.id, name, email }, { onConflict: "lesson_id,email" });
    if (error) { console.error(error); return { ok: false as const }; }
    return { ok: true as const };
  });

/** 自分が登録している空き枠通知（開催前・公開中のレッスンのみ）。メールは検証済みトークンのものだけを使う */
export const listMyWatches = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const email = String(context.claims.email ?? "").trim();
  if (!email) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("vacancy_watchers").select("lesson_id,lessons(title,level,lesson_date,start_time,end_time,court,coach,capacity,is_published)").eq("email", email);
  const rows = visibleWatches((data ?? []).flatMap((w) => (w.lessons ? [{ lesson_id: w.lesson_id, ...w.lessons }] : [])), todayJst());
  if (rows.length === 0) return [];
  const { data: res } = await supabaseAdmin.from("reservations").select("lesson_id").in("lesson_id", rows.map((r) => r.lesson_id)).eq("status", "booked");
  const counts: Record<string, number> = {};
  for (const r of res ?? []) counts[r.lesson_id] = (counts[r.lesson_id] ?? 0) + 1;
  return rows.map((r) => ({ ...r, booked: counts[r.lesson_id] ?? 0 }));
});

/** 空き枠通知の停止。本人のメールで登録された行だけを消す */
export const unwatchVacancy = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ lessonId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = String(context.claims.email ?? "").trim();
    if (!email) return { ok: false as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("vacancy_watchers").delete().eq("lesson_id", data.lessonId).eq("email", email);
    if (error) { console.error(error); return { ok: false as const }; }
    return { ok: true as const };
  });
