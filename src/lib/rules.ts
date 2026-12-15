export const LEVELS = ["初心者", "初級", "中級", "上級"] as const;
export const PRICE_PER_HOUR = 3000;
export const BELONGINGS = "運動着、飲み物、タオル、パドル（お持ちの場合）、室内シューズ（お持ちの場合）";

const toMin = (t: string) => { const [h, m] = t.split(":"); return Number(h ?? 0) * 60 + Number(m ?? 0); };
export function lessonPrice(start: string, end: string) {
  const mins = Math.max(0, toMin(end) - toMin(start));
  return Math.round((PRICE_PER_HOUR * mins) / 60);
}
/** レンタル料金：パドルのみ・シューズのみは1点分、両方はセット料金 */
export const RENTAL_ONE = 300;
export const RENTAL_BOTH = 500;
export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
export const RENTAL_NOTE = `1点 +${yen(RENTAL_ONE)}／パドルと室内シューズの両方 +${yen(RENTAL_BOTH)}`;
export const rentalFee = (paddle: boolean, shoes: boolean) => (paddle && shoes ? RENTAL_BOTH : paddle || shoes ? RENTAL_ONE : 0);
/** 支払額＝レッスン料金＋レンタル料金 */
export const bookingAmount = (start: string, end: string, paddle: boolean, shoes: boolean) => lessonPrice(start, end) + rentalFee(paddle, shoes);

/** 一覧のページ分け。範囲外のページは端のページに寄せる */
export const PAGE_SIZE = 5;
export function paginate<T>(list: T[], page: number, size: number = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(pages, Math.max(1, Math.floor(page) || 1));
  return { items: list.slice((p - 1) * size, p * size), page: p, pages };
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

/** パスワードの条件：8文字以上で、英字と数字の両方を含む */
export const PASSWORD_MIN = 8;
export const PASSWORD_HINT = `${PASSWORD_MIN}文字以上・英字と数字を含む`;
export const PASSWORD_ERROR = `パスワードは${PASSWORD_MIN}文字以上で、英字と数字の両方を入れてください。`;
export const PASSWORD_REJECTED = "このパスワードは設定できません。過去に流出が確認されているなど、推測されやすいものです。別のパスワードをお試しください。";
export const isValidPassword = (pw: string) => pw.length >= PASSWORD_MIN && /[A-Za-z]/.test(pw) && /[0-9]/.test(pw);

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
export type ReservationStatusKey = "booked" | "attended" | "member_cancel" | "admin_cancel" | "lesson_cancel";
/** 予約の状態。開催日を過ぎた予約は「受講済み」になる */
export function reservationStatusKey(r: { status: string; cancelled_by: string | null }, lessonDate: string, today: string): ReservationStatusKey {
  if (r.status === "booked") return lessonDate < today ? "attended" : "booked";
  if (r.cancelled_by === "admin") return "admin_cancel";
  if (r.cancelled_by === "lesson") return "lesson_cancel";
  return "member_cancel";
}
/** 受講者側では、運営による取り消しと開催中止をまとめて「運営によりキャンセル」と扱う */
export function memberStatusKey(r: { status: string; cancelled_by: string | null }, lessonDate: string, today: string) {
  const k = reservationStatusKey(r, lessonDate, today);
  return k === "lesson_cancel" ? "admin_cancel" : k;
}
export function reservationStatus(r: { status: string; cancelled_by: string | null; cancel_fee: number | null }, lessonDate: string, today: string) {
  const k = reservationStatusKey(r, lessonDate, today);
  if (k === "attended") return "受講済み";
  if (k === "booked") return "予約済み";
  if (k === "admin_cancel") return "運営キャンセル（全額返金）";
  if (k === "lesson_cancel") return "開催中止（全額返金）";
  return `受講者キャンセル（キャンセル料${yen(r.cancel_fee ?? 0)}）`;
}
/** 運営のレッスン一覧の3分類。過去開催は公開・非公開を問わず、新しい順 */
export function splitAdminLessons<T extends { lesson_date: string; is_published: boolean }>(list: T[], today: string) {
  const upcoming = list.filter((l) => l.lesson_date >= today);
  return {
    published: upcoming.filter((l) => l.is_published),
    unpublished: upcoming.filter((l) => !l.is_published),
    past: list.filter((l) => l.lesson_date < today).sort((a, b) => b.lesson_date.localeCompare(a.lesson_date)),
  };
}
/** 予約中（キャンセルしていない）レッスンのID。同じ人が同じレッスンを重ねて予約することはできない */
export const bookedLessonIds = (rows: { lesson_id: string; status: string }[]) => [...new Set(rows.filter((r) => r.status === "booked").map((r) => r.lesson_id))];
/** マイページに出す空き枠通知：過去開催・非公開を除き、開催が近い順 */
export function visibleWatches<T extends { lesson_date: string; start_time: string; is_published: boolean }>(list: T[], today: string) {
  return list.filter((l) => l.is_published && l.lesson_date >= today)
    .sort((a, b) => `${a.lesson_date}${a.start_time}`.localeCompare(`${b.lesson_date}${b.start_time}`));
}
/** 公開中レッスン全体の予約状況：予約数の合計／定員の合計と、その割合（%・四捨五入）。定員が0なら割合は出さない */
export function bookingTotals(rows: { booked: number; capacity: number }[]) {
  const booked = rows.reduce((a, l) => a + l.booked, 0);
  const capacity = rows.reduce((a, l) => a + l.capacity, 0);
  return { booked, capacity, rate: capacity > 0 ? Math.round((booked / capacity) * 100) : null };
}
/** 通知の記録の検索：1つの入力を、宛先メールの部分一致と通知IDの先頭一致の両方に使う。空欄なら null（絞り込みなし） */
export function notificationSearch(raw: string) {
  if (!raw.trim()) return null;
  const q = raw.trim().slice(0, 100).replace(/[^A-Za-z0-9@._+-]/g, "");
  const hex = q.replace(/-/g, "").toLowerCase();
  const uuid = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  const idRange = /^[0-9a-f]{1,32}$/.test(hex) ? { from: uuid(hex.padEnd(32, "0")), to: uuid(hex.padEnd(32, "f")) } : null;
  return { email: q, idRange };
}
export const CANCEL_POLICY = "7日前まで無料／6〜3日前は50%／2日前〜当日は100%";
export const ADMIN_CANCEL_NOTE = "運営側の都合（天候・コーチの事情・最少人数未達など）により、レッスンを中止または予約を取り消す場合があります。その場合、お支払い済みの料金は全額返金します。";
export const formatDate = (d: string) => {
  const dt = new Date(`${d}T00:00:00`);
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日（${"日月火水木金土"[dt.getDay()] ?? ""}）`;
};
export const hm = (t: string) => t.slice(0, 5);
