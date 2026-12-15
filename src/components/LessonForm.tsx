import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { adminSaveLesson, adminDeleteLesson } from "@/lib/admin.functions";
import { LEVELS, lessonPrice, yen } from "@/lib/rules";
import { Field, SelectInput, inputCls } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";

export interface LessonRow { id: string; title: string; level: string; lesson_date: string; start_time: string; end_time: string; coach: string; court: string; capacity: number; description: string; is_published: boolean }

export function LessonForm({ lesson, bookedCount = 0 }: { lesson?: LessonRow; bookedCount?: number }) {
  const save = useServerFn(adminSaveLesson); const del = useServerFn(adminDeleteLesson);
  const navigate = useNavigate(); const qc = useQueryClient();
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [times, setTimes] = useState({ s: lesson?.start_time.slice(0, 5) ?? "10:00", e: lesson?.end_time.slice(0, 5) ?? "11:00" });
  return (
    <form className="card-soft space-y-5 p-6" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget); const pub = f.get("is_published") === "on";
      if (lesson?.is_published && !pub && bookedCount > 0 && !confirm(`予約者${bookedCount}名の予約が取り消され、お詫びの通知が送られます。非公開にしますか？`)) return;
      setBusy(true); setError("");
      const r = await save({ data: { ...(lesson ? { id: lesson.id } : {}), title: String(f.get("title")), level: String(f.get("level")) as (typeof LEVELS)[number], lesson_date: String(f.get("lesson_date")), start_time: times.s, end_time: times.e,
        coach: String(f.get("coach")), court: String(f.get("court")), capacity: Number(f.get("capacity")), description: String(f.get("description")), is_published: pub } })
        .catch(() => ({ ok: false as const, error: "入力内容をご確認ください" }));
      setBusy(false);
      if (!r.ok) { setError(r.error); return; }
      await qc.invalidateQueries(); toast.success("保存しました"); navigate({ to: "/admin" });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="レッスン名"><input name="title" required maxLength={100} defaultValue={lesson?.title} className={inputCls} /></Field>
        <Field label="レベル"><SelectInput name="level" defaultValue={lesson?.level ?? "初心者"}>{LEVELS.map((o) => <option key={o}>{o}</option>)}</SelectInput></Field>
        <Field label="日付"><input name="lesson_date" type="date" required defaultValue={lesson?.lesson_date} className={inputCls} /></Field>
        <Field label="定員"><input name="capacity" type="number" min={1} max={100} required defaultValue={lesson?.capacity ?? 8} className={inputCls} /></Field>
        <Field label="開始時刻"><input type="time" required value={times.s} onChange={(e) => setTimes({ ...times, s: e.target.value })} className={inputCls} /></Field>
        <Field label="終了時刻"><input type="time" required value={times.e} onChange={(e) => setTimes({ ...times, e: e.target.value })} className={inputCls} /></Field>
        <Field label="コーチ"><input name="coach" defaultValue={lesson?.coach} className={inputCls} /></Field>
        <Field label="コート"><input name="court" defaultValue={lesson?.court} className={inputCls} /></Field>
      </div>
      <Field label="説明"><textarea name="description" rows={4} defaultValue={lesson?.description ?? ""} className={inputCls} /></Field>
      <p className="text-sm text-muted-foreground">料金（自動計算・1時間3,000円）：{yen(lessonPrice(times.s, times.e))}</p>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="is_published" defaultChecked={lesson?.is_published ?? true} className="size-4 accent-[var(--primary)]" />公開する</label>
      <p className="text-xs text-muted-foreground">定員を増やすと、空き枠通知に登録した方へお知らせします。公開中のレッスンを非公開・削除すると、予約者の予約を取り消してお詫びの通知を送ります。</p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        {lesson && <Button type="button" variant="destructive" className="mr-auto rounded-full" onClick={async () => {
          if (!confirm(bookedCount > 0 && lesson.is_published ? `予約者${bookedCount}名の予約が取り消され、お詫びの通知が送られます。削除しますか？` : "このレッスンを削除しますか？")) return;
          await del({ data: { id: lesson.id } }); await qc.invalidateQueries(); toast.success("削除しました"); navigate({ to: "/admin" });
        }}>削除</Button>}
        <Button asChild variant="outline" className="rounded-full"><Link to="/admin">戻る</Link></Button>
        <Button type="submit" disabled={busy} className="rounded-full">{lesson ? "更新する" : "登録する"}</Button>
      </div>
    </form>
  );
}
