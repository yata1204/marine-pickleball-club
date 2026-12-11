import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// No email domain yet: notifications are recorded, not sent.
export async function recordNotifications(admin: SupabaseClient<Database>, rows: { to_email: string; kind: string; subject: string; body: string; lesson_id?: string }[]) {
  if (rows.length === 0) return;
  const { error } = await admin.from("notification_log").insert(rows);
  if (error) console.error("notification_log insert failed", error);
}

export async function notifyVacancy(admin: SupabaseClient<Database>, lesson: { id: string; title: string; lesson_date: string }, reason: string) {
  const { data } = await admin.from("vacancy_watchers").select("name,email").eq("lesson_id", lesson.id);
  await recordNotifications(admin, (data ?? []).map((w) => ({
    to_email: w.email, kind: "vacancy", lesson_id: lesson.id,
    subject: `【空き枠のお知らせ】${lesson.title}`,
    body: `${w.name} 様\n${lesson.lesson_date}「${lesson.title}」に${reason}ため空きが出ました。ご予約はお早めにどうぞ。`,
  })));
}

export async function apologizeBookers(admin: SupabaseClient<Database>, lesson: { id: string; title: string; lesson_date: string }, action: string) {
  const { data } = await admin.from("reservations").select("id,name,email").eq("lesson_id", lesson.id).eq("status", "booked");
  const list = data ?? [];
  await recordNotifications(admin, list.map((r) => ({
    to_email: r.email, kind: "apology", lesson_id: lesson.id,
    subject: `【お詫び】${lesson.title} 開催中止のお知らせ`,
    body: `${r.name} 様\n誠に申し訳ございません。${lesson.lesson_date}「${lesson.title}」は${action}となりました。ご予約は取り消し、お支払い済みの料金は全額返金いたします。`,
  })));
  if (list.length) await admin.from("reservations").update({ status: "cancelled", cancel_fee: 0, cancelled_at: new Date().toISOString(), cancel_reason: `運営による${action}`, cancelled_by: "lesson" }).in("id", list.map((r) => r.id));
}
