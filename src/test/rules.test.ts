import { describe, expect, it } from "vitest";
import { cancelFeeRate, lessonPrice, sortLessons } from "@/lib/rules";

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
});
