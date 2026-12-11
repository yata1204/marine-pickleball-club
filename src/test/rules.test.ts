import { describe, expect, it } from "vitest";
import { adminCancelFields, bookedLessonIds, cancelFeeRate, filterLessons, isSessionExpired, lessonPrice, reservationStatus, sortLessons, weekRange } from "@/lib/rules";

describe("rules", () => {
  it("1時間3000円", () => { expect(lessonPrice("10:00", "11:00")).toBe(3000); expect(lessonPrice("10:00", "11:30")).toBe(4500); });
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
});
