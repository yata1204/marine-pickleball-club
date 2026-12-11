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
export function listWindow(today: Date = new Date()) {
  const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const end = new Date(today); end.setMonth(end.getMonth() + 1);
  return { from: f(today), to: f(end) };
}
export const formatDate = (d: string) => {
  const dt = new Date(`${d}T00:00:00`);
  return `${dt.getFullYear()}年${dt.getMonth() + 1}月${dt.getDate()}日（${"日月火水木金土"[dt.getDay()] ?? ""}）`;
};
export const hm = (t: string) => t.slice(0, 5);
export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
