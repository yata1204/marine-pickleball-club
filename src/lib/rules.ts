export const LEVELS = ["初心者", "初級", "中級", "上級"] as const;
export const PRICE_PER_HOUR = 3000;
export const BELONGINGS = "運動着、飲み物、タオル、パドル（お持ちの場合）、室内シューズ（お持ちの場合）";

const toMin = (t: string) => { const [h, m] = t.split(":"); return Number(h ?? 0) * 60 + Number(m ?? 0); };
export function lessonPrice(start: string, end: string) {
  const mins = Math.max(0, toMin(end) - toMin(start));
  return Math.round((PRICE_PER_HOUR * mins) / 60);
}
/** Days between today and lesson date (calendar days, JST-agnostic local). */
export function daysBefore(lessonDate: string, today: Date = new Date()) {
  const d = new Date(`${lessonDate}T00:00:00`);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}
/** 7日前まで無料 / 3〜6日前 50% / 2日前〜当日 100% */
export function cancelFeeRate(days: number) {
  if (days >= 7) return 0;
  if (days >= 3) return 0.5;
  return 1;
}
export function cancelFee(amount: number, lessonDate: string, today?: Date) {
  return Math.round(amount * cancelFeeRate(daysBefore(lessonDate, today)));
}
export interface SortableLesson { lesson_date: string; level: string; title: string }
export function sortLessons<T extends SortableLesson>(list: T[]) {
  const li = (l: string) => { const i = (LEVELS as readonly string[]).indexOf(l); return i < 0 ? 99 : i; };
  return [...list].sort((a, b) => a.lesson_date.localeCompare(b.lesson_date) || li(a.level) - li(b.level) || a.title.localeCompare(b.title, "ja"));
}
/** 最後の画面遷移からこの時間が過ぎるとログアウトする */
export const SESSION_LIMIT_MS = 30 * 60 * 1000;
export const isSessionExpired = (lastActivity: number, now: number) => !lastActivity || now - lastActivity > SESSION_LIMIT_MS;

/** 日本時間の今日（YYYY-MM-DD）。サーバーとブラウザで同じ日付になるようにする */
export const todayJst = (now: Date = new Date()) => new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
export const isDateStr = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
export function shiftDate(d: string, days: number) {
  const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}
/** その日を含む週（月曜はじまり〜日曜） */
export function weekRange(d: string) {
  const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
  const from = shiftDate(d, -((dow + 6) % 7));
  return { from, to: shiftDate(from, 6) };
}
export interface LessonFilter { view: string; date: string; coach: string }
/** 一覧の絞り込み：終了分は出さず、週・日・コーチで絞る */
export function filterLessons<T extends { lesson_date: string; coach: string }>(list: T[], f: LessonFilter, today: string) {
  const base = isDateStr(f.date) ? f.date : today;
  const w = weekRange(base);
  return list.filter((l) => l.lesson_date >= today
    && (!f.coach || l.coach === f.coach)
    && (f.view === "week" ? l.lesson_date >= w.from && l.lesson_date <= w.to : f.view === "day" ? l.lesson_date === base : true));
}

/** 運営によるキャンセルは常に全額返金（キャンセル料0円） */
export function adminCancelFields(reason: string, now: Date = new Date()) {
  return { status: "cancelled", cancel_fee: 0, cancelled_at: now.toISOString(), cancel_reason: reason.trim() || "運営によるキャンセル", cancelled_by: "admin" };
}
export function reservationStatus(r: { status: string; cancelled_by: string | null; cancel_fee: number | null }, lessonDate: string, today: string) {
  if (r.status === "booked") return lessonDate < today ? "受講済み" : "予約済み";
  if (r.cancelled_by === "admin") return "運営キャンセル（全額返金）";
  if (r.cancelled_by === "lesson") return "開催中止（全額返金）";
  return `受講者キャンセル（キャンセル料${yen(r.cancel_fee ?? 0)}）`;
}
/** 予約中（キャンセルしていない）レッスンのID。同じ人が同じレッスンを重ねて予約することはできない */
export const bookedLessonIds = (rows: { lesson_id: string; status: string }[]) => [...new Set(rows.filter((r) => r.status === "booked").map((r) => r.lesson_id))];
export const CANCEL_POLICY = "7日前まで無料／6〜3日前は50%／2日前〜当日は100%";
export const ADMIN_CANCEL_NOTE = "運営側の都合（天候・コーチの事情・最少人数未達など）により、レッスンを中止または予約を取り消す場合があります。その場合、お支払い済みの料金は全額返金します。";
export const formatDate = (d: string) => {
  const dt = new Date(`${d}T00:00:00`);
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日（${"日月火水木金土"[dt.getDay()] ?? ""}）`;
};
export const hm = (t: string) => t.slice(0, 5);
export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
