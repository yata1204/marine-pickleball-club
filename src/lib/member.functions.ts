import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cancelFee, formatDate, yen } from "./rules";

export const listMyReservations = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.from("reservations").select("id,status,amount,cancel_fee,created_at,lesson_id,lessons(title,level,lesson_date,start_time,end_time,court,coach)").eq("user_id", context.userId).order("created_at", { ascending: false });
  return data ?? [];
});

export const cancelMyReservation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("reservations").select("id,amount,status,name,email,lesson_id,lessons(id,title,lesson_date)").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!r || r.status !== "booked" || !r.lessons) return { ok: false as const, error: "キャンセルできない予約です" };
    const fee = cancelFee(r.amount, r.lessons.lesson_date);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("reservations").update({ status: "cancelled", cancel_fee: fee, cancelled_at: new Date().toISOString(), cancel_reason: "受講者によるキャンセル" }).eq("id", r.id);
    const n = await import("./notify.server");
    await n.recordNotifications(supabaseAdmin, [{ to_email: r.email, kind: "cancel", lesson_id: r.lesson_id, subject: `【キャンセル完了】${r.lessons.title}`, body: `${r.name} 様\n${formatDate(r.lessons.lesson_date)}「${r.lessons.title}」のキャンセルを受け付けました。キャンセル料：${yen(fee)}（返金額：${yen(r.amount - fee)}）` }]);
    await n.notifyVacancy(supabaseAdmin, r.lessons, "キャンセルがあった");
    return { ok: true as const, fee };
  });

/** 初回ログイン後のパスワード設定（現在のパスワードが無いため管理側で更新） */
export const setInitialPassword = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ password: z.string().min(6).max(72) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: p } = await context.supabase.from("profiles").select("must_set_password").eq("id", context.userId).maybeSingle();
    if (!p?.must_set_password) return { ok: false as const, error: "すでに設定済みです" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(context.userId, { password: data.password });
    if (error) return { ok: false as const, error: "パスワードを設定できませんでした" };
    await supabaseAdmin.from("profiles").update({ must_set_password: false }).eq("id", context.userId);
    return { ok: true as const };
  });

export const clearMustSetPassword = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("profiles").update({ must_set_password: false }).eq("id", context.userId);
  return { ok: true };
});
