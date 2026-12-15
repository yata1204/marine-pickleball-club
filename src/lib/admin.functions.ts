import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { LEVELS, sortLessons, adminCancelFields, formatDate, hm, todayJst, yen, notificationSearch } from "./rules";

async function adminClient(ctx: { supabase: SupabaseClient<Database>; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export const adminOverview = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const sb = await adminClient(context);
  const { data: lessons } = await sb.from("lessons").select("*");
  const { data: res } = await sb.from("reservations").select("lesson_id").eq("status", "booked");
  const { data: watchers } = await sb.from("vacancy_watchers").select("lesson_id");
  const c: Record<string, number> = {}; for (const r of res ?? []) c[r.lesson_id] = (c[r.lesson_id] ?? 0) + 1;
  const w: Record<string, number> = {}; for (const r of watchers ?? []) w[r.lesson_id] = (w[r.lesson_id] ?? 0) + 1;
  return sortLessons((lessons ?? []).map((l) => ({ ...l, booked: c[l.id] ?? 0, watchers: w[l.id] ?? 0 })));
});

export const adminGetLesson = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await adminClient(context);
    const { data: lesson } = await sb.from("lessons").select("*").eq("id", data.id).maybeSingle();
    if (!lesson) return null;
    const { data: reservations } = await sb.from("reservations").select("*").eq("lesson_id", data.id).order("created_at");
    const { data: watchers } = await sb.from("vacancy_watchers").select("*").eq("lesson_id", data.id).order("created_at");
    return { lesson, reservations: reservations ?? [], watchers: watchers ?? [] };
  });

const lessonSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(100), level: z.enum(LEVELS),
  lesson_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), start_time: z.string().regex(/^\d{2}:\d{2}/), end_time: z.string().regex(/^\d{2}:\d{2}/),
  coach: z.string().trim().max(100), court: z.string().trim().max(100),
  capacity: z.number().int().min(1).max(100), description: z.string().max(2000), is_published: z.boolean(),
});

export const adminSaveLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => lessonSchema.parse(d))
  .handler(async ({ data, context }) => {
    const sb = await adminClient(context);
    const { id, ...fields } = data;
    if (fields.end_time <= fields.start_time) return { ok: false as const, error: "終了時刻は開始時刻より後にしてください" };
    const n = await import("./notify.server");
    if (!id) {
      const { data: l, error } = await sb.from("lessons").insert(fields).select("id").single();
      if (error) return { ok: false as const, error: "保存に失敗しました" };
      return { ok: true as const, id: l.id };
    }
    const { data: before } = await sb.from("lessons").select("*").eq("id", id).maybeSingle();
    if (!before) return { ok: false as const, error: "レッスンが見つかりません" };
    if (before.is_published && !fields.is_published) await n.apologizeBookers(sb, before, "非公開（開催中止）");
    const { error } = await sb.from("lessons").update(fields).eq("id", id);
    if (error) return { ok: false as const, error: "保存に失敗しました" };
    if (fields.is_published && fields.capacity > before.capacity) await n.notifyVacancy(sb, { id, title: fields.title, lesson_date: fields.lesson_date }, "予約枠が増えた");
    return { ok: true as const, id };
  });

export const adminDeleteLesson = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await adminClient(context);
    const { data: l } = await sb.from("lessons").select("*").eq("id", data.id).maybeSingle();
    if (!l) return { ok: false as const };
    if (l.is_published) await (await import("./notify.server")).apologizeBookers(sb, l, "削除（開催中止）");
    await sb.from("lessons").delete().eq("id", data.id);
    return { ok: true as const };
  });

/** 運営による個別キャンセル：常に全額返金。お詫びの連絡は記録のみ（実送信なし） */
export const adminCancelReservation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), reason: z.string().trim().max(200), notify: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await adminClient(context);
    const { data: r } = await sb.from("reservations").select("id,status,name,email,amount,lesson_id,lessons(id,title,lesson_date,start_time,end_time,is_published)").eq("id", data.id).maybeSingle();
    if (!r || r.status !== "booked" || !r.lessons) return { ok: false as const, error: "キャンセルできない予約です" };
    const { error } = await sb.from("reservations").update(adminCancelFields(data.reason)).eq("id", r.id).eq("status", "booked");
    if (error) { console.error(error); return { ok: false as const, error: "キャンセルに失敗しました" }; }
    const n = await import("./notify.server");
    const l = r.lessons;
    if (data.notify) await n.recordNotifications(sb, [{
      to_email: r.email, kind: "apology", lesson_id: r.lesson_id, subject: `【お詫び】${l.title} ご予約取り消しのお知らせ`,
      body: `${r.name} 様\n誠に申し訳ございません。${formatDate(l.lesson_date)} ${hm(l.start_time)}〜${hm(l.end_time)}「${l.title}」のご予約を、運営側の都合により取り消しさせていただきました。${data.reason ? `\n理由：${data.reason}` : ""}\nお支払い済みの料金 ${yen(r.amount)} は全額返金いたします。`,
    }]);
    if (l.is_published && l.lesson_date >= todayJst()) await n.notifyVacancy(sb, l, "キャンセルがあった");
    return { ok: true as const };
  });

export const adminNotifications = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ q: z.string().max(200).default("") }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const sb = await adminClient(context);
    const latest = () => sb.from("notification_log").select("*").order("created_at", { ascending: false }).limit(100);
    const s = notificationSearch(data.q);
    if (!s) return (await latest()).data ?? [];
    // 宛先メールの部分一致と、通知IDの先頭一致（UUIDの範囲）を別々に引いて合わせる
    const [byEmail, byId] = await Promise.all([
      s.email ? latest().ilike("to_email", `%${s.email.replace(/_/g, "\\_")}%`) : null,
      s.idRange ? latest().gte("id", s.idRange.from).lte("id", s.idRange.to) : null,
    ]);
    const rows = new Map([...(byEmail?.data ?? []), ...(byId?.data ?? [])].map((r) => [r.id, r]));
    return [...rows.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100);
  });

