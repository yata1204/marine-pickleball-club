import { describe, expect, it } from "vitest";
import { adminCancelFields, bookedLessonIds, bookingAmount, cancelFeeRate, filterLessons, isSessionExpired, isValidPassword, lessonPrice, bookingTotals, notificationSearch, memberStatusKey, paginate, rentalFee, reservationStatus, reservationStatusKey, sortLessons, splitAdminLessons, visibleWatches, weekRange } from "@/lib/rules";

describe("rules", () => {
  it("1時間3000円", () => { expect(lessonPrice("10:00", "11:00")).toBe(3000); expect(lessonPrice("10:00", "11:30")).toBe(4500); });
  it("レンタル料金：1点は300円、パドル＋シューズは500円を加算", () => {
    expect(rentalFee(false, false)).toBe(0);
    expect(rentalFee(true, false)).toBe(300);
    expect(rentalFee(false, true)).toBe(300);
    expect(rentalFee(true, true)).toBe(500);
    expect(bookingAmount("10:00", "11:30", false, false)).toBe(4500);
    expect(bookingAmount("10:00", "11:30", true, false)).toBe(4800);
    expect(bookingAmount("10:00", "11:30", true, true)).toBe(5000);
  });
  it("ページ分け：1ページ5件", () => {
    const list = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(paginate(list, 1)).toEqual({ items: [1, 2, 3, 4, 5], page: 1, pages: 3 });
    expect(paginate(list, 3)).toEqual({ items: [11, 12], page: 3, pages: 3 });
    expect(paginate(list, 99).page).toBe(3);
    expect(paginate(list, 0).page).toBe(1);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pages: 1 });
    expect(paginate([1, 2, 3, 4, 5], 1).pages).toBe(1);
  });
  it("予約の状態での絞り込みキー", () => {
    const today = "2026-12-15";
    expect(reservationStatusKey({ status: "booked", cancelled_by: null }, "2026-12-15", today)).toBe("booked");
    expect(reservationStatusKey({ status: "booked", cancelled_by: null }, "2026-12-14", today)).toBe("attended");
    expect(reservationStatusKey({ status: "cancelled", cancelled_by: "member" }, "2026-12-20", today)).toBe("member_cancel");
    expect(reservationStatusKey({ status: "cancelled", cancelled_by: "admin" }, "2026-12-20", today)).toBe("admin_cancel");
    expect(reservationStatusKey({ status: "cancelled", cancelled_by: "lesson" }, "2026-12-20", today)).toBe("lesson_cancel");
    expect(memberStatusKey({ status: "cancelled", cancelled_by: "lesson" }, "2026-12-20", today)).toBe("admin_cancel");
    expect(memberStatusKey({ status: "cancelled", cancelled_by: null }, "2026-12-20", today)).toBe("member_cancel");
  });
  it("運営のレッスン一覧：公開中・非公開・過去開催に分ける", () => {
    const list = [
      { id: "a", lesson_date: "2026-12-10", is_published: true },
      { id: "b", lesson_date: "2026-12-14", is_published: false },
      { id: "c", lesson_date: "2026-12-15", is_published: true },
      { id: "d", lesson_date: "2026-12-16", is_published: false },
      { id: "e", lesson_date: "2026-12-20", is_published: true },
    ];
    const s = splitAdminLessons(list, "2026-12-15");
    expect(s.published.map((l) => l.id)).toEqual(["c", "e"]);
    expect(s.unpublished.map((l) => l.id)).toEqual(["d"]);
    expect(s.past.map((l) => l.id)).toEqual(["b", "a"]);
  });
  it("キャンセル料", () => {
    expect(cancelFeeRate(7)).toBe(0); expect(cancelFeeRate(6)).toBe(0.5); expect(cancelFeeRate(3)).toBe(0.5);
    expect(cancelFeeRate(2)).toBe(1); expect(cancelFeeRate(1)).toBe(1); expect(cancelFeeRate(0)).toBe(1);
  });
  it("並び順 日付>レベル>名前", () => {
    const r = sortLessons([
      { lesson_date: "2026-01-02", level: "初心者", title: "A" },
      { lesson_date: "2026-01-01", level: "上級", title: "A" },
      { lesson_date: "2026-01-01", level: "初心者", title: "B" },
      { lesson_date: "2026-01-01", level: "初心者", title: "A" },
    ]);
    expect(r.map((x) => `${x.lesson_date}${x.level}${x.title}`)).toEqual(["2026-01-01初心者A", "2026-01-01初心者B", "2026-01-01上級A", "2026-01-02初心者A"]);
  });
  it("ログインは最後の画面遷移から30分で切れる", () => {
    const t = 1_700_000_000_000;
    expect(isSessionExpired(t, t + 29 * 60 * 1000)).toBe(false);
    expect(isSessionExpired(t, t + 31 * 60 * 1000)).toBe(true);
    expect(isSessionExpired(0, t)).toBe(true);
  });
  it("運営によるキャンセルは全額返金", () => {
    const f = adminCancelFields("  ");
    expect(f.cancel_fee).toBe(0); expect(f.status).toBe("cancelled"); expect(f.cancelled_by).toBe("admin");
    expect(adminCancelFields("コーチ急病").cancel_reason).toBe("コーチ急病");
  });
  it("予約の状態表示", () => {
    const today = "2026-12-12";
    expect(reservationStatus({ status: "booked", cancelled_by: null, cancel_fee: null }, "2026-12-12", today)).toBe("予約済み");
    expect(reservationStatus({ status: "booked", cancelled_by: null, cancel_fee: null }, "2026-12-11", today)).toBe("受講済み");
    expect(reservationStatus({ status: "cancelled", cancelled_by: "member", cancel_fee: 1500 }, "2026-12-20", today)).toBe("受講者キャンセル（キャンセル料1,500円）");
    expect(reservationStatus({ status: "cancelled", cancelled_by: "admin", cancel_fee: 0 }, "2026-12-20", today)).toBe("運営キャンセル（全額返金）");
    expect(reservationStatus({ status: "cancelled", cancelled_by: "lesson", cancel_fee: 0 }, "2026-12-20", today)).toBe("開催中止（全額返金）");
  });
  it("一覧の絞り込み：過去は出さず、1か月より先も出す。週・日・コーチで絞れる", () => {
    const list = [
      { lesson_date: "2026-12-11", coach: "コーチA" },
      { lesson_date: "2026-12-12", coach: "コーチA" },
      { lesson_date: "2026-12-14", coach: "コーチB" },
      { lesson_date: "2026-12-20", coach: "コーチA" },
      { lesson_date: "2027-03-01", coach: "コーチB" },
    ];
    const today = "2026-12-12";
    const dates = (f: { view: string; date: string; coach: string }) => filterLessons(list, f, today).map((l) => l.lesson_date);
    expect(dates({ view: "all", date: "", coach: "" })).toEqual(["2026-12-12", "2026-12-14", "2026-12-20", "2027-03-01"]);
    expect(weekRange("2026-12-16")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(dates({ view: "week", date: "2026-12-16", coach: "" })).toEqual(["2026-12-14", "2026-12-20"]);
    expect(dates({ view: "day", date: "2026-12-14", coach: "" })).toEqual(["2026-12-14"]);
    expect(dates({ view: "all", date: "", coach: "コーチB" })).toEqual(["2026-12-14", "2027-03-01"]);
    expect(dates({ view: "week", date: "2026-12-16", coach: "コーチA" })).toEqual(["2026-12-20"]);
  });
  it("同じレッスンは重ねて予約できない（キャンセル済みなら再予約できる）", () => {
    const rows = [{ lesson_id: "a", status: "booked" }, { lesson_id: "a", status: "booked" }, { lesson_id: "b", status: "cancelled" }];
    expect(bookedLessonIds(rows)).toEqual(["a"]);
    expect(bookedLessonIds(rows).includes("b")).toBe(false);
  });
  it("マイページの空き枠通知：過去開催と非公開は出さず、開催が近い順に並べる", () => {
    const w = (id: string, lesson_date: string, start_time: string, is_published = true) => ({ id, lesson_date, start_time, is_published });
    const list = [w("later", "2026-12-20", "10:00"), w("past", "2026-12-11", "10:00"), w("hidden", "2026-12-15", "10:00", false), w("today-pm", "2026-12-12", "15:00"), w("today-am", "2026-12-12", "09:00")];
    expect(visibleWatches(list, "2026-12-12").map((x) => x.id)).toEqual(["today-am", "today-pm", "later"]);
  });
  it("ダッシュボードの予約状況：公開中レッスンの予約数合計／定員合計と割合", () => {
    expect(bookingTotals([{ booked: 6, capacity: 8 }, { booked: 8, capacity: 8 }, { booked: 0, capacity: 4 }])).toEqual({ booked: 14, capacity: 20, rate: 70 });
    expect(bookingTotals([{ booked: 1, capacity: 3 }])).toEqual({ booked: 1, capacity: 3, rate: 33 });
    expect(bookingTotals([])).toEqual({ booked: 0, capacity: 0, rate: null });
  });
  it("通知の検索：メールは部分一致、通知IDは先頭一致の範囲にする", () => {
    expect(notificationSearch("  ")).toBeNull();
    expect(notificationSearch(" Taro@Example.com ")).toEqual({ email: "Taro@Example.com", idRange: null });
    expect(notificationSearch("3f2a")).toEqual({ email: "3f2a", idRange: { from: "3f2a0000-0000-0000-0000-000000000000", to: "3f2affff-ffff-ffff-ffff-ffffffffffff" } });
    const id = "3F2A9C1E-0b1c-4d2e-8f3a-123456789abc";
    expect(notificationSearch(id)?.idRange).toEqual({ from: id.toLowerCase(), to: id.toLowerCase() });
    expect(notificationSearch("a,b)%*")?.email).toBe("ab");
    expect(notificationSearch("％％")).toEqual({ email: "", idRange: null });
  });
  it("パスワードは8文字以上で、英字と数字の両方が必要", () => {
    expect(isValidPassword("abcd1234")).toBe(true);
    expect(isValidPassword("Pickle-2026")).toBe(true);
    expect(isValidPassword("abc1234")).toBe(false); // 7文字
    expect(isValidPassword("abcdefgh")).toBe(false); // 数字なし
    expect(isValidPassword("12345678")).toBe(false); // 英字なし
    expect(isValidPassword("")).toBe(false);
  });
});
